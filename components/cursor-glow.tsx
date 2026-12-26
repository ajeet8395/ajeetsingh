"use client"

import { useEffect, useRef } from "react"

// A soft light that follows the mouse. Skipped on touch screens and for reduced motion.
export default function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return

    const move = (event: PointerEvent) => {
      const glow = ref.current
      if (!glow) return
      glow.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`
      glow.style.opacity = "1"
    }

    window.addEventListener("pointermove", move)
    return () => window.removeEventListener("pointermove", move)
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-40 opacity-0 transition-[transform,opacity] duration-300 ease-out"
    >
      <div className="h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.14),transparent_70%)]" />
    </div>
  )
}
