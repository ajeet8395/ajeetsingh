"use client"

import { useEffect, useRef } from "react"

const SIZE = 34
const EDGE = 12
const WANDER_SPEED = 70 // pixels per second
const FOLLOW_SPEED = 160
const STOP_DISTANCE = 30 // stay beside the cursor, not under it
const SHOOT_MS = 160 // web flies out to the clicked spot
const PULL_MS = 450 // spider reels itself in
const FADE_MS = 500

// Hip, knee and foot of each left-side leg; the right side is mirrored
const LEGS = [
  "M-3 -3 L-10 -9 L-13 -16",
  "M-4 -1 L-13 -5 L-17 -9",
  "M-4 1 L-13 4 L-17 9",
  "M-3 3 L-10 10 L-12 16",
]

export default function Spider() {
  const ref = useRef<HTMLDivElement>(null)
  const webRef = useRef<SVGSVGElement>(null)
  const lineRef = useRef<SVGLineElement>(null)
  const knotRef = useRef<SVGPathElement>(null)

  useEffect(() => {
    const el = ref.current
    const web = webRef.current
    const line = lineRef.current
    const knot = knotRef.current
    if (!el || !web || !line || !knot) return

    const maxX = () => Math.max(EDGE, document.documentElement.clientWidth - SIZE - EDGE)
    const maxY = () => Math.max(EDGE, window.innerHeight - SIZE - EDGE)
    const clamp = (v: number, hi: number) => Math.min(Math.max(v, EDGE), hi)
    const randomPoint = () => ({
      x: EDGE + Math.random() * (maxX() - EDGE),
      y: EDGE + Math.random() * (maxY() - EDGE),
    })

    const pos = randomPoint()
    let target = randomPoint()
    let angle = 0 // degrees, 0 = facing up
    let restUntil = 0
    let lastTime = performance.now()
    let lastScroll = window.scrollY
    let frame = 0

    const half = SIZE / 2
    let cursor: { x: number; y: number } | null = null // null on touch screens or off the page
    let jump: { start: number; from: { x: number; y: number }; to: { x: number; y: number }; anchor: { x: number; y: number } } | null = null

    const onScroll = () => {
      // Drift a little with the page, while staying on screen
      pos.y = clamp(pos.y - (window.scrollY - lastScroll) * 0.15, maxY())
      lastScroll = window.scrollY
    }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") cursor = { x: e.clientX, y: e.clientY }
    }
    const onPointerLeave = () => {
      cursor = null
    }
    const turnTowards = (dx: number, dy: number, amount: number) => {
      const wanted = (Math.atan2(dx, -dy) * 180) / Math.PI
      const turn = ((wanted - angle + 540) % 360) - 180
      angle += turn * amount
      return turn
    }
    const onClick = (e: MouseEvent) => {
      // detail is 0 for keyboard "clicks", which have no screen position
      if (e.detail === 0) return
      const from = { x: pos.x, y: pos.y }
      const dx = e.clientX - (from.x + half)
      const dy = e.clientY - (from.y + half)
      const distance = Math.hypot(dx, dy) || 1
      const travel = Math.max(0, distance - STOP_DISTANCE * 0.6)
      const to = { x: clamp(from.x + (dx / distance) * travel, maxX()), y: clamp(from.y + (dy / distance) * travel, maxY()) }
      jump = { start: performance.now(), from, to, anchor: { x: e.clientX, y: e.clientY } }
      turnTowards(dx, dy, 1)
      knot.setAttribute("transform", `translate(${e.clientX} ${e.clientY})`)
    }

    // Returns true while the spider should move its legs
    const crawl = (now: number, dt: number) => {
      let goal = target
      let speed = WANDER_SPEED
      let stopAt = 2

      if (cursor) {
        goal = { x: cursor.x - half, y: cursor.y - half }
        speed = FOLLOW_SPEED
        stopAt = STOP_DISTANCE
      } else if (now < restUntil) {
        return false
      }

      const dx = clamp(goal.x, maxX()) - pos.x
      const dy = clamp(goal.y, maxY()) - pos.y
      const distance = Math.hypot(dx, dy)

      if (distance <= stopAt) {
        if (!cursor) {
          restUntil = now + 800 + Math.random() * 2200
          target = randomPoint()
        }
        return false
      }

      // Turn towards the goal first, then crawl
      const turn = turnTowards(dx, dy, Math.min(1, dt * 8))
      if (Math.abs(turn) < 40) {
        const step = Math.min(distance - stopAt, speed * dt)
        pos.x += (dx / distance) * step
        pos.y += (dy / distance) * step
      }
      return true
    }

    // Shoot the web, reel in along it, then let it fade
    const swing = (now: number) => {
      if (!jump) return false
      const t = now - jump.start
      const shot = Math.min(1, Math.max(0, t / SHOOT_MS))
      const pull = Math.min(1, Math.max(0, (t - SHOOT_MS) / PULL_MS))
      const eased = pull * pull * (3 - 2 * pull)
      pos.x = jump.from.x + (jump.to.x - jump.from.x) * eased
      pos.y = jump.from.y + (jump.to.y - jump.from.y) * eased

      const x = pos.x + half
      const y = pos.y + half
      line.setAttribute("x1", x.toFixed(1))
      line.setAttribute("y1", y.toFixed(1))
      line.setAttribute("x2", (x + (jump.anchor.x - x) * shot).toFixed(1))
      line.setAttribute("y2", (y + (jump.anchor.y - y) * shot).toFixed(1))
      knot.style.display = shot >= 1 ? "" : "none"
      web.style.opacity = String(Math.min(1, Math.max(0, 1 - (t - SHOOT_MS - PULL_MS) / FADE_MS)))

      if (t >= SHOOT_MS + PULL_MS + FADE_MS) {
        jump = null
        web.style.opacity = "0"
        restUntil = now + 600
        target = randomPoint()
        return false
      }
      return pull < 1
    }

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      const reeling = jump !== null && now - jump.start < SHOOT_MS + PULL_MS
      // While the web fades the spider is already free to walk again
      const swinging = swing(now)
      const walking = reeling ? swinging : crawl(now, dt)

      el.dataset.walking = String(walking)
      el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) rotate(${angle.toFixed(1)}deg)`
      frame = requestAnimationFrame(tick)
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    document.documentElement.addEventListener("pointerleave", onPointerLeave)
    window.addEventListener("click", onClick)
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("pointermove", onPointerMove)
      document.documentElement.removeEventListener("pointerleave", onPointerLeave)
      window.removeEventListener("click", onClick)
    }
  }, [])

  return (
    <>
      <svg
        ref={webRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 h-full w-full text-foreground/60 opacity-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      >
        <line ref={lineRef} />
        <path ref={knotRef} d="M-9 0H9M0 -9V9M-6 -6L6 6M-6 6L6 -6M-5 0L-3.5 -3.5L0 -5L3.5 -3.5L5 0L3.5 3.5L0 5L-3.5 3.5Z" />
      </svg>
      <div
        ref={ref}
        aria-hidden="true"
        className="spider pointer-events-none fixed left-0 top-0 z-40 text-foreground/80"
        style={{ width: SIZE, height: SIZE }}
      >
        <svg viewBox="-19 -19 38 38" width={SIZE} height={SIZE} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          {[1, -1].map((side) => (
            <g key={side} transform={`scale(${side} 1)`}>
              {LEGS.map((d, i) => (
                // Neighbouring and opposite legs step out of phase
                <path key={d} d={d} className={(i + (side === 1 ? 0 : 1)) % 2 ? "spider-leg spider-leg-late" : "spider-leg"} />
              ))}
            </g>
          ))}
          <g fill="currentColor" stroke="none">
            <ellipse cx="0" cy="4.5" rx="5" ry="6.5" />
            <circle cx="0" cy="-3.5" r="3.5" />
          </g>
        </svg>
      </div>
    </>
  )
}
