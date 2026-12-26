"use client"

import { useEffect, useRef } from "react"

const EDGE_X = 16
const EDGE_Y = 24
// Click reaction: look left and right, then wave goodbye
const GREET_MS = 1700
const LOOK_MS = 600
const SHOT_MS = 180 // time the clicked web takes to reach its spot
const WEB_RADIUS = 56

// Cobweb drawn around (0, 0): straight spokes joined by rings that sag inwards
const COBWEB_PATH = (() => {
  const spokes = 8
  const at = (i: number, r: number) => {
    const a = (i / spokes) * Math.PI * 2 + 0.2
    return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
  }
  let d = ""
  for (let i = 0; i < spokes; i++) d += `M0 0L${at(i, WEB_RADIUS)}`
  for (const r of [WEB_RADIUS * 0.32, WEB_RADIUS * 0.6, WEB_RADIUS * 0.86]) {
    d += `M${at(0, r)}`
    for (let i = 0; i < spokes; i++) d += `Q${at(i + 0.5, r * 0.78)} ${at(i + 1, r)}`
  }
  return d
})()
const CANVAS_W_DESKTOP = 196
const CANVAS_H_DESKTOP = 228
const CANVAS_W_MOBILE = 144
const CANVAS_H_MOBILE = 168

const MATERIAL_TEXTURES: Record<
  string,
  { map: string; normal: string; roughness: string; metalness?: string; roughnessScale?: number; metalnessScale?: number }
> = {
  Rubber: {
    map: "Rubber_BaseColor.jpg",
    normal: "Rubber_Normal.jpg",
    roughness: "Rubber_Roughness.jpg",
    roughnessScale: 1.0,
    metalnessScale: 0.08,
  },
  Frames: {
    map: "Frames_BaseColor.jpg",
    normal: "Frames_Normal.jpg",
    roughness: "Frames_Roughness.jpg",
    roughnessScale: 0.9,
    metalnessScale: 0.25,
  },
  Lens: {
    map: "Lens_BaseColor.jpg",
    normal: "Lens_Normal.jpg",
    roughness: "Lens_Roughness.jpg",
    metalness: "Lens_Metallic.jpg",
    roughnessScale: 1.0,
    metalnessScale: 0.85,
  },
  Logo: {
    map: "Logo_BaseColor.jpg",
    normal: "Logo_Normal.jpg",
    roughness: "Logo_Roughness.jpg",
    roughnessScale: 0.95,
    metalnessScale: 0.2,
  },
  Black: {
    map: "Black_BaseColor.jpg",
    normal: "Black_Normal.jpg",
    roughness: "Black_Roughness.jpg",
    metalness: "Black_Metallic.jpg",
    roughnessScale: 1.0,
    metalnessScale: 0.55,
  },
  Red: {
    map: "Red_BaseColor.jpg",
    normal: "Red_Normal.jpg",
    roughness: "Red_Roughness.jpg",
    metalness: "Red_Metallic.jpg",
    roughnessScale: 1.0,
    metalnessScale: 0.5,
  },
  Mask: {
    map: "Mask_BaseColor.jpg",
    normal: "Mask_Normal.jpg",
    roughness: "Mask_Roughness.jpg",
    metalness: "Mask_Metallic.jpg",
    roughnessScale: 1.0,
    metalnessScale: 0.45,
  },
  Boots: {
    map: "Boots_BaseColor.jpg",
    normal: "Boots_Normal.jpg",
    roughness: "Boots_Roughness.jpg",
    metalness: "Boots_Metallic.jpg",
    roughnessScale: 0.95,
    metalnessScale: 0.55,
  },
}

const TEX_BASE = "/models/spider-man/textures/"
const MODEL_PATH = "/models/spider-man/ffhrig.fbx"

export default function SpiderMan() {
  const containerRef = useRef<HTMLDivElement>(null)
  const webLineRef = useRef<SVGLineElement>(null)
  const webDotRef = useRef<SVGCircleElement>(null)
  const webSvgRef = useRef<SVGSVGElement>(null)
  const shotSvgRef = useRef<SVGSVGElement>(null)
  const shotLineRef = useRef<SVGLineElement>(null)
  const cobwebRef = useRef<SVGPathElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof window === "undefined") return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    // Leave the heavy model out when the visitor has asked to save data
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return

    let disposed = false
    let idleTimer = 0
    let rafId = 0
    let cleanupResources: (() => void) | null = null

    const init = async () => {
      const THREE = await import("three")
      const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js")
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js")

      if (disposed) return

      const getSize = () =>
        window.innerWidth < 640
          ? { w: CANVAS_W_MOBILE, h: CANVAS_H_MOBILE }
          : { w: CANVAS_W_DESKTOP, h: CANVAS_H_DESKTOP }

      let { w, h } = getSize()
      container.style.width = `${w}px`
      container.style.height = `${h}px`

      let renderer: InstanceType<typeof THREE.WebGLRenderer>
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        })
      } catch {
        return
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(w, h)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.2
      renderer.domElement.style.display = "block"
      renderer.domElement.style.width = "100%"
      renderer.domElement.style.height = "100%"
      container.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100)
      camera.position.set(0, 0.14, 4.9)
      camera.lookAt(0, 0.08, 0)

      // Soft studio environment map for crisp fabric & metallic lens reflections
      const pmrem = new THREE.PMREMGenerator(renderer)
      const envScene = new RoomEnvironment()
      const envRT = pmrem.fromScene(envScene, 0.04)
      scene.environment = envRT.texture
      scene.environmentIntensity = 0.75
      envScene.dispose()
      pmrem.dispose()

      // Three-point + hemisphere lighting
      const hemi = new THREE.HemisphereLight(0xf5f8ff, 0x2a2f3d, 1.1)
      scene.add(hemi)

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.2)
      keyLight.position.set(2.5, 4, 4)
      scene.add(keyLight)

      const fillLight = new THREE.DirectionalLight(0xbcd4ff, 0.9)
      fillLight.position.set(-3, 1.5, 2)
      scene.add(fillLight)

      const rimLight = new THREE.DirectionalLight(0xff6b6b, 0.9)
      rimLight.position.set(0, 2.5, -3.5)
      scene.add(rimLight)

      // Load textures once (cached by filename)
      const textureLoader = new THREE.TextureLoader()
      const loadedTextures: InstanceType<typeof THREE.Texture>[] = []
      const textureCache = new Map<string, InstanceType<typeof THREE.Texture>>()

      const getTex = (filename: string, isColor: boolean) => {
        const cached = textureCache.get(filename)
        if (cached) return cached
        const tex = textureLoader.load(TEX_BASE + filename)
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
        tex.flipY = true
        tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
        textureCache.set(filename, tex)
        loadedTextures.push(tex)
        return tex
      }

      const fbxLoader = new FBXLoader()
      let fbx: InstanceType<typeof THREE.Group>
      try {
        fbx = await fbxLoader.loadAsync(MODEL_PATH)
      } catch (err) {
        if (process.env.NODE_ENV !== "production") {
          console.warn("Failed to load Spider-Man FBX model:", err)
        }
        envRT.dispose()
        renderer.dispose()
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement)
        }
        return
      }

      if (disposed) {
        renderer.dispose()
        renderer.domElement.remove()
        envRT.dispose()
        return
      }

      const createdMaterials: InstanceType<typeof THREE.Material>[] = []
      const morphTargets: { mesh: InstanceType<typeof THREE.SkinnedMesh>; squintIdx: number; openIdx: number }[] = []

      // Apply PBR materials
      fbx.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        const nextMats = mats.map((m) => {
          const name = (m?.name || "").trim()
          const cfg = MATERIAL_TEXTURES[name]
          if (!cfg) return m

          const mat = new THREE.MeshStandardMaterial({
            name,
            map: getTex(cfg.map, true),
            normalMap: getTex(cfg.normal, false),
            roughnessMap: getTex(cfg.roughness, false),
            metalnessMap: cfg.metalness ? getTex(cfg.metalness, false) : null,
            roughness: cfg.roughnessScale ?? 0.8,
            metalness: cfg.metalnessScale ?? 0.1,
            envMapIntensity: name === "Lens" ? 1.3 : 0.8,
            normalScale: new THREE.Vector2(name === "Lens" ? 0.5 : 0.9, name === "Lens" ? 0.5 : 0.9),
          })
          createdMaterials.push(mat)
          return mat
        })

        obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0]
        obj.castShadow = false
        obj.receiveShadow = false
        obj.frustumCulled = false

        if (obj instanceof THREE.SkinnedMesh && obj.morphTargetDictionary && obj.morphTargetInfluences) {
          const dict = obj.morphTargetDictionary
          const squintKey = Object.keys(dict).find((k) => k.toLowerCase().includes("squint"))
          const openKey = Object.keys(dict).find((k) => k.toLowerCase().includes("open"))
          if (squintKey || openKey) {
            morphTargets.push({
              mesh: obj,
              squintIdx: squintKey ? dict[squintKey] : -1,
              openIdx: openKey ? dict[openKey] : -1,
            })
          }
        }
      })

      // Wrap model in pivot for clean scaling, centering, and facing/tilt transforms
      const characterGroup = new THREE.Group()
      const modelWrapper = new THREE.Group()
      modelWrapper.add(fbx)
      characterGroup.add(modelWrapper)
      scene.add(characterGroup)

      // Compute rest-pose bounding box to normalize height cleanly to ~1.9 units
      modelWrapper.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(fbx)
      const size = new THREE.Vector3()
      const center = new THREE.Vector3()
      box.getSize(size)
      box.getCenter(center)

      const targetHeight = 1.95
      const normScale = size.y > 0.001 ? targetHeight / size.y : 1
      fbx.scale.multiplyScalar(normScale)
      fbx.position.set(-center.x * normScale, -center.y * normScale, -center.z * normScale)
      modelWrapper.updateMatrixWorld(true)

      // Record rest transforms for model-space bone posing:
      // Q_local = R_parentRest^-1 * D_model * R_parentRest * Q_localRest
      interface BoneRest {
        bone: InstanceType<typeof THREE.Bone>
        localRest: InstanceType<typeof THREE.Quaternion>
        parentRestWorld: InstanceType<typeof THREE.Quaternion>
        parentRestWorldInv: InstanceType<typeof THREE.Quaternion>
      }

      const boneMap = new Map<string, BoneRest[]>()
      const rootWorldQ = new THREE.Quaternion()
      modelWrapper.getWorldQuaternion(rootWorldQ)
      const rootWorldQInv = rootWorldQ.clone().invert()

      // FBXLoader creates a separate cloned skeleton per SkinnedMesh (ffh, eyes, bands)
      // and strips dots via PropertyBinding.sanitizeNodeName (e.g. "hand.r" -> "handr").
      // Store ALL bone instances per sanitized name so body, eyes, and wrist bands stay synced.
      fbx.traverse((obj) => {
        if (!(obj instanceof THREE.Bone)) return
        const cleanName = obj.name.trim()
        const parentWorldQ = new THREE.Quaternion()
        if (obj.parent) {
          obj.parent.getWorldQuaternion(parentWorldQ)
          parentWorldQ.premultiply(rootWorldQInv)
        }
        const entry: BoneRest = {
          bone: obj,
          localRest: obj.quaternion.clone(),
          parentRestWorld: parentWorldQ,
          parentRestWorldInv: parentWorldQ.clone().invert(),
        }
        const list = boneMap.get(cleanName)
        if (list) list.push(entry)
        else boneMap.set(cleanName, [entry])
      })

      const handRightBone = boneMap.get("handr")?.[0]?.bone ?? null
      const handLeftBone = boneMap.get("handl")?.[0]?.bone ?? null

      // Reusable math temporaries (zero per-frame allocations)
      const axisX = new THREE.Vector3(1, 0, 0)
      const axisY = new THREE.Vector3(0, 1, 0)
      const axisZ = new THREE.Vector3(0, 0, 1)
      const tmpQ1 = new THREE.Quaternion()
      const tmpQ2 = new THREE.Quaternion()
      const tmpDelta = new THREE.Quaternion()
      const handWorldPos = new THREE.Vector3()
      const handNDC = new THREE.Vector3()

      // weight < 1 blends from the pose already on the bone, so reactions ease in and out
      const poseBone = (name: string, rx: number, ry: number, rz: number, weight = 1) => {
        const entries = boneMap.get(name)
        if (!entries) return
        // Apply pitch (X), yaw (Y), roll (Z) in character model space (+X left, +Y up, +Z forward)
        tmpDelta.identity()
        if (ry !== 0) {
          tmpQ1.setFromAxisAngle(axisY, ry)
          tmpDelta.multiply(tmpQ1)
        }
        if (rx !== 0) {
          tmpQ1.setFromAxisAngle(axisX, rx)
          tmpDelta.multiply(tmpQ1)
        }
        if (rz !== 0) {
          tmpQ1.setFromAxisAngle(axisZ, rz)
          tmpDelta.multiply(tmpQ1)
        }
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i]
          tmpQ2
            .copy(entry.parentRestWorldInv)
            .multiply(tmpDelta)
            .multiply(entry.parentRestWorld)
            .multiply(entry.localRest)
          if (weight >= 1) entry.bone.quaternion.copy(tmpQ2)
          else entry.bone.quaternion.slerp(tmpQ2, weight)
        }
      }

      const curlFinger = (side: "l" | "r", curl: number) => {
        const sign = side === "l" ? -1 : 1
        const fingers = ["index", "middle", "ring", "pinky"]
        for (const f of fingers) {
          poseBone(`c_${f}1${side}`, curl * 0.22, 0, sign * curl * 0.5)
          poseBone(`c_${f}2${side}`, curl * 0.25, 0, sign * curl * 0.65)
          poseBone(`c_${f}3${side}`, curl * 0.2, 0, sign * curl * 0.5)
        }
        poseBone(`c_thumb1${side}`, curl * 0.2, -sign * curl * 0.25, sign * curl * 0.2)
        poseBone(`c_thumb2${side}`, curl * 0.2, 0, sign * curl * 0.3)
      }

      // Thwip! (classic Spider-Man web-shooter hand: index & pinky out, middle & ring curled)
      const poseWebHand = (side: "l" | "r") => {
        const sign = side === "l" ? -1 : 1
        poseBone(`c_index1${side}`, -0.1, 0, -sign * 0.1)
        poseBone(`c_index2${side}`, 0, 0, 0)
        poseBone(`c_index3${side}`, 0, 0, 0)
        poseBone(`c_pinky1${side}`, -0.1, 0, -sign * 0.1)
        poseBone(`c_pinky2${side}`, 0, 0, 0)
        poseBone(`c_pinky3${side}`, 0, 0, 0)
        poseBone(`c_middle1${side}`, 0.3, 0, sign * 0.95)
        poseBone(`c_middle2${side}`, 0.3, 0, sign * 1.1)
        poseBone(`c_middle3${side}`, 0.2, 0, sign * 0.7)
        poseBone(`c_ring1${side}`, 0.3, 0, sign * 0.95)
        poseBone(`c_ring2${side}`, 0.3, 0, sign * 1.1)
        poseBone(`c_ring3${side}`, 0.2, 0, sign * 0.7)
        poseBone(`c_thumb1${side}`, 0.1, -sign * 0.2, sign * 0.1)
      }

      // Motion state (web-swinging across the viewport + brief heroic mid-air pauses)
      const maxX = () => Math.max(EDGE_X, document.documentElement.clientWidth - w - EDGE_X)
      const maxY = () => Math.max(EDGE_Y, window.innerHeight - h - EDGE_Y)
      const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

      const startPos = { x: maxX(), y: Math.min(maxY(), window.innerHeight * 0.55) }
      const targetPos = { x: Math.max(EDGE_X, maxX() * 0.25), y: Math.min(maxY(), window.innerHeight * 0.28) }
      const pos = { x: startPos.x, y: startPos.y }

      let phase: "swing" | "hover" = "swing"
      let phaseStart = performance.now()
      let phaseDuration = 2800
      let swingHand: "r" | "l" = "r"
      let arcDip = 120
      let facing = -1 // -1 facing left, +1 facing right
      let currentYaw = -0.55
      let currentRoll = 0
      let currentPitch = 0.08
      let currentSquint = 0
      let nextBlinkAt = performance.now() + 2600
      let webAnchorX = window.innerWidth * 0.5
      let webAnchorY = -20
      let webOpacity = 0
      let lastScrollY = window.scrollY
      let lastFrameTime = performance.now()
      let revealed = false

      let greetStart = -1 // -1 means not greeting
      const smooth = (v: number) => {
        const x = clamp(v, 0, 1)
        return x * x * (3 - 2 * x)
      }

      // The canvas ignores the pointer so it never blocks the page; hit-test its middle instead
      const isOverCharacter = (e: MouseEvent) => {
        const target = e.target as Element | null
        if (target?.closest?.("a, button, input, textarea, select, label, [role=button]")) return false
        const x = e.clientX - pos.x
        const y = e.clientY - pos.y
        return revealed && x > w * 0.2 && x < w * 0.8 && y > h * 0.1 && y < h * 0.9
      }
      // "Thwip": a short burst of filtered noise sweeping downwards, so no audio file is needed
      let audio: AudioContext | null = null
      const playThwip = () => {
        try {
          audio ??= new AudioContext()
          void audio.resume()
          const length = 0.22
          const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate)
          const data = buffer.getChannelData(0)
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
          const source = audio.createBufferSource()
          source.buffer = buffer
          const filter = audio.createBiquadFilter()
          filter.type = "bandpass"
          filter.Q.value = 1.4
          const gain = audio.createGain()
          const start = audio.currentTime
          filter.frequency.setValueAtTime(6000, start)
          filter.frequency.exponentialRampToValueAtTime(900, start + length)
          gain.gain.setValueAtTime(0.001, start)
          gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02)
          gain.gain.exponentialRampToValueAtTime(0.001, start + length)
          source.connect(filter).connect(gain).connect(audio.destination)
          source.start(start)
        } catch {
          // Sound is optional; the animation still runs without it
        }
      }

      // Where the clicked web lands: up and to the side of the free hand, kept on screen
      const shotTarget = { x: 0, y: 0 }
      const onClick = (e: MouseEvent) => {
        if (greetStart >= 0 || !isOverCharacter(e)) return
        greetStart = performance.now()
        const margin = WEB_RADIUS + 8
        shotTarget.x = clamp(pos.x + w * 0.5 + 200, margin, document.documentElement.clientWidth - margin)
        shotTarget.y = clamp(pos.y + h * 0.5 - 150, margin, window.innerHeight - margin)
        playThwip()
      }
      const onPointerMove = (e: PointerEvent) => {
        document.documentElement.style.cursor = isOverCharacter(e) ? "pointer" : ""
      }

      // Layered on top of the current pose; k is the body weight, arm follows after the look
      const poseGreeting = (g: number, k: number) => {
        const arm = smooth((g - LOOK_MS + 150) / 220) * k
        const look = g < LOOK_MS ? Math.sin((g / LOOK_MS) * Math.PI * 2) : 0
        const wave = Math.sin(((g - LOOK_MS) / 1000) * Math.PI * 6)

        poseBone("spine_01x", 0.04, 0, 0, k)
        poseBone("spine_02x", 0.02, 0, 0, k)
        poseBone("spine_03x", 0, 0, 0, k)
        poseBone("neckx", 0, look * 0.25, 0, k)
        poseBone("headx", -0.05, look * 0.55, look === 0 ? wave * 0.06 : 0, k)

        poseBone("shoulderr", 0, 0, -0.12, arm)
        poseBone("arm_stretchr", 0, 0, -0.2, arm)
        poseBone("forearm_stretchr", 0, 0, -1.15 + wave * 0.4, arm)
        poseBone("handr", 0, 0, wave * 0.2, arm)
        for (const f of ["index", "middle", "ring", "pinky"]) {
          for (const i of [1, 2, 3]) poseBone(`c_${f}${i}r`, 0, 0, 0, arm)
        }
        poseBone("c_thumb1r", 0, 0, 0, arm)
        poseBone("c_thumb2r", 0, 0, 0, arm)

        // Left arm stays aimed at the web it just shot, middle and ring fingers curled
        poseBone("shoulderl", 0, 0, 0.15, k)
        poseBone("arm_stretchl", 0, 0, 0.45, k)
        poseBone("forearm_stretchl", 0, 0, 0.1, k)
        poseBone("handl", 0, 0, 0, k)
        for (const f of ["index", "middle", "ring", "pinky"]) {
          const curl = f === "middle" || f === "ring" ? -1 : 0
          for (const i of [1, 2, 3]) poseBone(`c_${f}${i}l`, 0.25 * -curl, 0, curl * 0.9, k)
        }
      }

      const pickNextSwing = (now: number) => {
        startPos.x = pos.x
        startPos.y = pos.y
        const vw = maxX()
        const vh = maxY()
        // Swing generally toward the opposite side of the viewport for lively traversal
        const goLeft = pos.x > vw * 0.5
        const destX = goLeft
          ? EDGE_X + Math.random() * vw * 0.42
          : vw * 0.58 + Math.random() * vw * 0.42
        const destY = EDGE_Y + vh * (0.12 + Math.random() * 0.65)
        targetPos.x = clamp(destX, EDGE_X, vw)
        targetPos.y = clamp(destY, EDGE_Y, vh)

        const dist = Math.hypot(targetPos.x - startPos.x, targetPos.y - startPos.y)
        phase = "swing"
        phaseStart = now
        phaseDuration = clamp(dist * 4.2 + 1000, 1800, 3800)
        arcDip = clamp(dist * 0.28, 70, 190)
        facing = targetPos.x >= startPos.x ? 1 : -1
        swingHand = facing > 0 ? "l" : "r"

        // Anchor point sits above the viewport slightly ahead of the swing midpoint
        webAnchorX = (startPos.x + targetPos.x) * 0.5 + w * 0.5 + facing * 60
        webAnchorY = -30
      }

      const pickHover = (now: number) => {
        phase = "hover"
        phaseStart = now
        phaseDuration = 1200 + Math.random() * 1100
      }

      const onResize = () => {
        const next = getSize()
        if (next.w !== w || next.h !== h) {
          w = next.w
          h = next.h
          container.style.width = `${w}px`
          container.style.height = `${h}px`
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer.setSize(w, h)
        }
        pos.x = clamp(pos.x, EDGE_X, maxX())
        pos.y = clamp(pos.y, EDGE_Y, maxY())
      }

      const onScroll = () => {
        const delta = window.scrollY - lastScrollY
        lastScrollY = window.scrollY
        const shift = clamp(delta * 0.25, -40, 40)
        pos.y = clamp(pos.y + shift, EDGE_Y, maxY())
        startPos.y = clamp(startPos.y + shift, EDGE_Y, maxY())
        targetPos.y = clamp(targetPos.y + shift, EDGE_Y, maxY())
      }

      window.addEventListener("resize", onResize, { passive: true })
      window.addEventListener("scroll", onScroll, { passive: true })
      window.addEventListener("click", onClick)
      window.addEventListener("pointermove", onPointerMove, { passive: true })

      const tick = (now: number) => {
        if (disposed) return
        const frameMs = now - lastFrameTime
        const dt = Math.min(frameMs / 1000, 0.05)
        lastFrameTime = now
        const t = now * 0.001

        let greetTime = 0
        let greet = 0
        if (greetStart >= 0) {
          greetTime = Math.max(0, now - greetStart)
          if (greetTime >= GREET_MS) greetStart = -1
          else {
            greet = smooth(greetTime / 220) * smooth((GREET_MS - greetTime) / 280)
            // Hold the current swing or hover where it is, to resume it afterwards
            phaseStart += frameMs
          }
        }
        const free = 1 - greet

        const elapsed = now - phaseStart
        const rawProgress = clamp(elapsed / phaseDuration, 0, 1)

        // Smooth easing for web swing vs gentle hover
        let swingBlend = 0
        let bobY = Math.sin(t * 2.6) * 0.035

        if (phase === "swing") {
          const eased =
            rawProgress < 0.5
              ? 2 * rawProgress * rawProgress
              : 1 - Math.pow(-2 * rawProgress + 2, 2) / 2
          const pendulumDip = Math.sin(rawProgress * Math.PI) * arcDip

          const nextX = startPos.x + (targetPos.x - startPos.x) * eased
          const nextY = startPos.y + (targetPos.y - startPos.y) * eased + pendulumDip
          const vx = (nextX - pos.x) / Math.max(dt, 0.008)

          pos.x = clamp(nextX, EDGE_X, maxX())
          pos.y = clamp(nextY, EDGE_Y, maxY())

          // Smoothly blend pose and web line during swing
          swingBlend = Math.sin(rawProgress * Math.PI)
          const targetYaw = facing * 0.62
          const targetRoll = clamp(-vx * 0.00055, -0.34, 0.34)
          const targetPitch = 0.14 + swingBlend * 0.08
          currentYaw += (targetYaw - currentYaw) * Math.min(1, dt * 4.5)
          currentRoll += (targetRoll - currentRoll) * Math.min(1, dt * 5)
          currentPitch += (targetPitch - currentPitch) * Math.min(1, dt * 4.5)
          webOpacity = clamp(Math.sin(rawProgress * Math.PI) * 1.6, 0, 0.85)
          bobY = 0

          if (rawProgress >= 1) {
            pickHover(now)
          }
        } else {
          // Hover / mid-air heroic pause
          const drift = Math.sin(t * 1.8) * 6
          pos.y = clamp(pos.y + Math.sin(t * 2.2) * dt * 12, EDGE_Y, maxY())
          const targetYaw = facing * 0.25 + Math.sin(t * 1.1) * 0.12
          const targetRoll = Math.sin(t * 1.4) * 0.05
          const targetPitch = 0.08 + Math.sin(t * 1.8) * 0.04
          currentYaw += (targetYaw - currentYaw) * Math.min(1, dt * 3.5)
          currentRoll += (targetRoll - currentRoll) * Math.min(1, dt * 3.5)
          currentPitch += (targetPitch - currentPitch) * Math.min(1, dt * 3.5)
          webOpacity = Math.max(0, webOpacity - dt * 3.5)
          bobY = drift * 0.006

          if (rawProgress >= 1) {
            pickNextSwing(now)
          }
        }

        // Expressive eye lens squint animation
        let targetSquint = 0
        if (phase === "swing" && rawProgress > 0.15 && rawProgress < 0.85) {
          targetSquint = 0.45
        }
        if (now > nextBlinkAt) {
          const blinkPhase = (now - nextBlinkAt) / 260
          if (blinkPhase < 1) {
            targetSquint = Math.max(targetSquint, Math.sin(blinkPhase * Math.PI))
          } else {
            nextBlinkAt = now + 2800 + Math.random() * 3400
          }
        }
        currentSquint += (targetSquint - currentSquint) * Math.min(1, dt * 12)
        for (const mt of morphTargets) {
          if (mt.squintIdx >= 0 && mt.mesh.morphTargetInfluences) {
            mt.mesh.morphTargetInfluences[mt.squintIdx] = currentSquint
          }
          if (mt.openIdx >= 0 && mt.mesh.morphTargetInfluences) {
            mt.mesh.morphTargetInfluences[mt.openIdx] = Math.max(0, (1 - currentSquint) * 0.2)
          }
        }

        // --- Procedural Heroic Spider-Man Pose ---
        const breath = Math.sin(t * 2.5) * 0.03
        const isSwingRight = swingHand === "r"

        // Torso slight athletic forward lean + twist into the swing
        poseBone("spine_01x", 0.14 + swingBlend * 0.1 + breath, currentYaw * 0.18, 0)
        poseBone("spine_02x", 0.1 + swingBlend * 0.06, -facing * swingBlend * 0.14, 0)
        poseBone("spine_03x", 0.06 + breath, -facing * swingBlend * 0.08, 0)
        poseBone("neckx", -0.1 - swingBlend * 0.08, facing * 0.14, 0)
        poseBone("headx", -0.14 - swingBlend * 0.08 + Math.sin(t * 1.3) * 0.04, facing * 0.2 + Math.sin(t * 0.9) * 0.08, -currentRoll * 0.4)

        // Arms: one reaches up gripping the web strand during swings, other trails dynamically
        if (isSwingRight) {
          // Right arm reaches UP & forward to hold web line
          const rRaise = THREE.MathUtils.lerp(-0.9, -1.35, swingBlend)
          poseBone("shoulderr", 0, 0, -0.22 * swingBlend)
          poseBone("arm_stretchr", 0.16 + swingBlend * 0.18, 0.22 + swingBlend * 0.12, rRaise + breath)
          poseBone("forearm_stretchr", 0.15 + swingBlend * 0.12, 0.1, THREE.MathUtils.lerp(0.65, 0.18, swingBlend))
          poseBone("handr", 0.08, 0, 0.1)
          if (swingBlend > 0.25) curlFinger("r", 0.95)
          else poseWebHand("r")

          // Left arm bends out/back heroically (with Thwip gesture in mid-air!)
          poseBone("shoulderl", 0, 0, 0.06)
          poseBone("arm_stretchl", 0.22 + swingBlend * 0.28, 0.25, THREE.MathUtils.lerp(-1.02, -0.45, swingBlend) - breath)
          poseBone("forearm_stretchl", -0.45 - swingBlend * 0.15, -0.15, -0.55)
          poseBone("handl", 0.1, 0, -0.1)
          poseWebHand("l")
        } else {
          // Left arm reaches UP & forward to hold web line
          const lRaise = THREE.MathUtils.lerp(0.9, 1.35, swingBlend)
          poseBone("shoulderl", 0, 0, 0.22 * swingBlend)
          poseBone("arm_stretchl", 0.16 + swingBlend * 0.18, -0.22 - swingBlend * 0.12, lRaise - breath)
          poseBone("forearm_stretchl", 0.15 + swingBlend * 0.12, -0.1, THREE.MathUtils.lerp(-0.65, -0.18, swingBlend))
          poseBone("handl", 0.08, 0, -0.1)
          if (swingBlend > 0.25) curlFinger("l", 0.95)
          else poseWebHand("l")

          // Right arm bends out/back heroically (with Thwip gesture!)
          poseBone("shoulderr", 0, 0, -0.06)
          poseBone("arm_stretchr", 0.22 + swingBlend * 0.28, -0.25, THREE.MathUtils.lerp(1.02, 0.45, swingBlend) + breath)
          poseBone("forearm_stretchr", -0.45 - swingBlend * 0.15, 0.15, 0.55)
          poseBone("handr", 0.1, 0, 0.1)
          poseWebHand("r")
        }

        // Dynamic Spider-Man tucked knees (asymmetric mid-air crouch!)
        const legWave = Math.sin(t * 2.4) * 0.06
        if (facing >= 0) {
          // Left leg tucked high, right leg trailing
          poseBone("thigh_stretchl", -1.12 - swingBlend * 0.2 + legWave, 0.18, 0.16)
          poseBone("leg_stretchl", 1.52 + swingBlend * 0.18, 0, 0)
          poseBone("footl", 0.35, 0, 0)
          poseBone("thigh_stretchr", -0.45 + swingBlend * 0.35 - legWave, -0.16, -0.14)
          poseBone("leg_stretchr", 0.95 + swingBlend * 0.15, 0, 0)
          poseBone("footr", 0.42, 0, 0)
        } else {
          // Right leg tucked high, left leg trailing
          poseBone("thigh_stretchr", -1.12 - swingBlend * 0.2 + legWave, -0.18, -0.16)
          poseBone("leg_stretchr", 1.52 + swingBlend * 0.18, 0, 0)
          poseBone("footr", 0.35, 0, 0)
          poseBone("thigh_stretchl", -0.45 + swingBlend * 0.35 - legWave, 0.16, 0.14)
          poseBone("leg_stretchl", 0.95 + swingBlend * 0.15, 0, 0)
          poseBone("footl", 0.42, 0, 0)
        }

        if (greet > 0) poseGreeting(greetTime, greet)

        // Overall body orientation & subtle vertical hover (turns to face the visitor when greeting)
        characterGroup.rotation.set(currentPitch * free, currentYaw * free, currentRoll * free)
        characterGroup.position.set(0, bobY, 0)

        // Position floating canvas
        container.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`
        if (!revealed) {
          container.style.opacity = "1"
          revealed = true
        }

        renderer.render(scene, camera)

        const shotSvg = shotSvgRef.current
        const shotLine = shotLineRef.current
        const cobweb = cobwebRef.current
        if (shotSvg && shotLine && cobweb) {
          if (greet > 0 && handLeftBone) {
            handLeftBone.getWorldPosition(handWorldPos)
            handNDC.copy(handWorldPos).project(camera)
            const fromX = pos.x + (handNDC.x * 0.5 + 0.5) * w
            const fromY = pos.y + (-handNDC.y * 0.5 + 0.5) * h
            const travel = smooth(greetTime / SHOT_MS)
            const spread = smooth((greetTime - SHOT_MS) / 200)
            shotLine.setAttribute("x1", fromX.toFixed(1))
            shotLine.setAttribute("y1", fromY.toFixed(1))
            shotLine.setAttribute("x2", (fromX + (shotTarget.x - fromX) * travel).toFixed(1))
            shotLine.setAttribute("y2", (fromY + (shotTarget.y - fromY) * travel).toFixed(1))
            cobweb.setAttribute("transform", `translate(${shotTarget.x} ${shotTarget.y}) scale(${spread.toFixed(3)})`)
            shotSvg.style.opacity = smooth((GREET_MS - greetTime) / 400).toFixed(3)
          } else {
            shotSvg.style.opacity = "0"
          }
        }

        // Update SVG web line from Spider-Man's gripping wrist to anchor above viewport
        const line = webLineRef.current
        const dot = webDotRef.current
        const svg = webSvgRef.current
        const activeHand = isSwingRight ? handRightBone : handLeftBone
        if (line && dot && svg && activeHand && webOpacity * free > 0.02) {
          activeHand.getWorldPosition(handWorldPos)
          handNDC.copy(handWorldPos).project(camera)
          const screenX = pos.x + (handNDC.x * 0.5 + 0.5) * w
          const screenY = pos.y + (-handNDC.y * 0.5 + 0.5) * h
          line.setAttribute("x1", screenX.toFixed(1))
          line.setAttribute("y1", screenY.toFixed(1))
          line.setAttribute("x2", webAnchorX.toFixed(1))
          line.setAttribute("y2", webAnchorY.toFixed(1))
          dot.setAttribute("cx", screenX.toFixed(1))
          dot.setAttribute("cy", screenY.toFixed(1))
          svg.style.opacity = (webOpacity * free).toFixed(3)
        } else if (svg) {
          svg.style.opacity = "0"
        }

        rafId = requestAnimationFrame(tick)
      }

      rafId = requestAnimationFrame(tick)

      cleanupResources = () => {
        window.removeEventListener("resize", onResize)
        window.removeEventListener("scroll", onScroll)
        window.removeEventListener("click", onClick)
        window.removeEventListener("pointermove", onPointerMove)
        document.documentElement.style.cursor = ""
        void audio?.close()
        fbx.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose()
          }
        })
        createdMaterials.forEach((m) => m.dispose())
        loadedTextures.forEach((t) => t.dispose())
        envRT.dispose()
        renderer.dispose()
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement)
        }
      }
    }

    // Start only after the page has loaded, so text and images appear first
    const start = () => {
      idleTimer = window.setTimeout(init, 1200)
    }
    if (document.readyState === "complete") start()
    else window.addEventListener("load", start, { once: true })

    return () => {
      disposed = true
      window.removeEventListener("load", start)
      window.clearTimeout(idleTimer)
      cancelAnimationFrame(rafId)
      cleanupResources?.()
    }
  }, [])

  return (
    <>
      <svg
        ref={webSvgRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 h-full w-full opacity-0"
      >
        <line
          ref={webLineRef}
          x1="0"
          y1="0"
          x2="0"
          y2="0"
          stroke="currentColor"
          className="text-foreground/75"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle ref={webDotRef} cx="0" cy="0" r="2.2" fill="currentColor" className="text-foreground/80" />
      </svg>
      <svg
        ref={shotSvgRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 h-full w-full text-foreground/70 opacity-0"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      >
        <line ref={shotLineRef} strokeWidth="1.5" />
        <path ref={cobwebRef} d={COBWEB_PATH} strokeWidth="1" />
      </svg>
      <div
        ref={containerRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-40 opacity-0 transition-opacity duration-500"
        style={{ filter: "drop-shadow(0 12px 18px rgba(0, 0, 0, 0.28))" }}
      />
    </>
  )
}
