"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

export type Room = {
  id: string
  name: string
  english: string
  area: number
  center: [number, number]
  size: [number, number]
  color: number
  flooring: string
  palette: string[]
}

const roomDefinitions: Room[] = [
  { id: "living", name: "客厅", english: "Living room", area: 32, center: [-3, -2], size: [7, 6], color: 0xc9b9a4, flooring: "浅橡木 · 人字拼", palette: ["#c9b9a4", "#d4cabd", "#a9aa9e"] },
  { id: "kitchen", name: "厨房", english: "Kitchen", area: 16, center: [4.2, -3], size: [4.5, 4.5], color: 0xb8b4aa, flooring: "暖灰石材", palette: ["#b8b4aa", "#c8bda8", "#898982"] },
  { id: "dining", name: "餐厅", english: "Dining room", area: 14, center: [4.2, 2], size: [4.5, 4], color: 0xc7b79e, flooring: "浅橡木 · 人字拼", palette: ["#c7b79e", "#d1c9bb", "#a99075"] },
  { id: "master", name: "主卧", english: "Primary bedroom", area: 24, center: [-3.5, 5.5], size: [6.5, 5], color: 0xc7b79e, flooring: "烟熏橡木", palette: ["#c7b79e", "#b6ada0", "#918776"] },
  { id: "bath", name: "卫浴", english: "Bathroom", area: 10, center: [4, 6.5], size: [4, 3.5], color: 0xaaa9a2, flooring: "米白洞石", palette: ["#aaa9a2", "#d3cfc7", "#92928a"] },
  { id: "office", name: "书房", english: "Study", area: 14, center: [-3.5, -8], size: [5.5, 4], color: 0xc4b598, flooring: "自然橡木", palette: ["#c4b598", "#b1a48f", "#d3c7b6"] },
  { id: "guest", name: "次卧", english: "Guest room", area: 18, center: [4, -8], size: [5, 4], color: 0xc9b9a4, flooring: "浅橡木", palette: ["#c9b9a4", "#d2c6b4", "#a49b90"] },
  { id: "balcony", name: "阳台", english: "Balcony", area: 17, center: [-3.5, 10], size: [6.5, 2.5], color: 0x9f9a8d, flooring: "防滑户外砖", palette: ["#9f9a8d", "#b4ad9f", "#77766f"] },
]

function makeBox(
  scene: THREE.Scene,
  dimensions: [number, number, number],
  position: [number, number, number],
  color: number,
  options: { roughness?: number; metalness?: number; radius?: number } = {},
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...dimensions),
    new THREE.MeshStandardMaterial({ color, roughness: options.roughness ?? 0.82, metalness: options.metalness ?? 0 }),
  )
  mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

function addRoom(scene: THREE.Scene, room: Room, floorMap: Map<string, THREE.Mesh>) {
  const [width, depth] = room.size
  const [x, z] = room.center
  const floor = makeBox(scene, [width, 0.18, depth], [x, 0, z], room.color)
  floorMap.set(room.id, floor)

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: 0.9 })
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, 2.15, 0.14), wallMat)
  back.position.set(x, 1.12, z - depth / 2)
  back.castShadow = true
  scene.add(back)
  const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, depth), wallMat.clone())
  side.position.set(x - width / 2, 1.12, z)
  side.castShadow = true
  scene.add(side)

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xebe5dc, roughness: 0.76 })
  const edge = new THREE.Mesh(new THREE.BoxGeometry(width, 0.055, 0.06), trimMat)
  edge.position.set(x, 0.15, z + depth / 2)
  scene.add(edge)

  if (room.id === "living") {
    makeBox(scene, [2.6, 0.48, 0.95], [x - 0.45, 0.42, z + 1.25], 0x899182)
    makeBox(scene, [2.6, 0.72, 0.2], [x - 0.45, 0.82, z + 1.62], 0x929b89)
    makeBox(scene, [0.2, 0.65, 1.05], [x - 1.65, 0.72, z + 1.3], 0x788272)
    makeBox(scene, [1.35, 0.16, 0.75], [x + 0.55, 0.45, z - 0.35], 0xa88a68)
    makeBox(scene, [1.5, 0.06, 0.9], [x + 0.55, 0.55, z - 0.35], 0xc4a782)
    makeBox(scene, [0.12, 1.35, 1.85], [x + width / 2 - 0.26, 0.82, z - 1.15], 0x302f2d, { roughness: 0.36 })
    makeBox(scene, [1.5, 0.06, 0.95], [x - 2.1, 0.14, z - 1.2], 0xb4a68f)
  }
  if (room.id === "kitchen") {
    makeBox(scene, [width - 0.55, 0.92, 0.72], [x, 0.55, z - depth / 2 + 0.58], 0xede9e1, { roughness: 0.3 })
    makeBox(scene, [width - 0.45, 0.12, 0.78], [x, 1.04, z - depth / 2 + 0.58], 0xc7c0b4, { roughness: 0.32 })
    makeBox(scene, [1.15, 0.88, 1.1], [x + 0.55, 0.52, z + 0.15], 0xc5b49d)
  }
  if (room.id === "dining") {
    makeBox(scene, [1.75, 0.12, 1.1], [x, 0.82, z], 0x9f7956)
    for (const [dx, dz] of [[-0.68, -0.38], [0.68, -0.38], [-0.68, 0.38], [0.68, 0.38]] as const) {
      makeBox(scene, [0.12, 0.7, 0.12], [x + dx, 0.42, z + dz], 0x806248)
    }
    for (const [dx, dz] of [[-1.15, 0], [1.15, 0], [0, -1.02], [0, 1.02]] as const) {
      makeBox(scene, [0.48, 0.46, 0.48], [x + dx, 0.38, z + dz], 0x827c6d)
    }
  }
  if (room.id === "master" || room.id === "guest") {
    makeBox(scene, [2.25, 0.52, 2.55], [x, 0.38, z + 0.35], room.id === "master" ? 0xddd4c7 : 0xc4c7c4)
    makeBox(scene, [2.3, 0.13, 1.02], [x, 0.72, z - 0.32], room.id === "master" ? 0xb9a998 : 0xa8b1b1)
    makeBox(scene, [0.62, 0.55, 0.62], [x - 1.75, 0.38, z - 1.12], 0xa98f73)
    makeBox(scene, [1.35, 1.65, 0.16], [x + width / 2 - 0.27, 0.91, z - 0.55], 0xb5a78e)
  }
  if (room.id === "bath") {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.48, 0.18, 32), new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.2 }))
    basin.position.set(x - 0.72, 0.72, z - 0.45)
    scene.add(basin)
    makeBox(scene, [1.18, 0.62, 1.52], [x + 0.82, 0.39, z + 0.56], 0xf1eee9, { roughness: 0.22 })
    makeBox(scene, [1.15, 1.8, 0.06], [x + width / 2 - 0.28, 0.94, z - 0.55], 0xb7c0bd, { roughness: 0.18, metalness: 0.12 })
  }
  if (room.id === "office") {
    makeBox(scene, [2.5, 0.12, 0.85], [x, 0.82, z - 0.78], 0x8e6e4e)
    makeBox(scene, [1.05, 0.72, 0.08], [x, 1.28, z - 1.12], 0x343a3d, { roughness: 0.3 })
    makeBox(scene, [0.72, 0.5, 0.62], [x, 0.36, z + 0.42], 0x747c79)
    makeBox(scene, [0.55, 1.75, 0.45], [x - 1.95, 0.88, z - 1.48], 0xa5886b)
  }
  if (room.id === "balcony") {
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe7eee9, roughness: 0.12, transmission: 0.35, transparent: true, opacity: 0.46 })
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width, 1.12, 0.075), glassMat)
    rail.position.set(x, 0.7, z + depth / 2 - 0.08)
    scene.add(rail)
    makeBox(scene, [0.8, 0.78, 0.8], [x - 1.7, 0.42, z - 0.08], 0x8a907b)
  }
}

export function RoomScene({ activeRoom, viewMode, lightsOn, brightness, ambience, accentColor }: { activeRoom: Room; viewMode: "3d" | "plan" | "wireframe" | "whole"; lightsOn: boolean; brightness: number; ambience: number; accentColor: string }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const ambientLightRef = useRef<THREE.HemisphereLight | null>(null)
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null)
  const floorMapRef = useRef<Map<string, THREE.Mesh>>(new Map())
  const gridRef = useRef<THREE.GridHelper | null>(null)
  const [sceneUnavailable, setSceneUnavailable] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })
    } catch {
      setSceneUnavailable(true)
      return
    }

    const scene = new THREE.Scene()
    sceneRef.current = scene
    scene.background = new THREE.Color("#e3e4e7")
    scene.fog = new THREE.Fog("#e3e4e7", 35, 72)
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
    camera.position.set(20, 19, 23)
    cameraRef.current = camera
    const ambient = new THREE.HemisphereLight(0xfffbf3, 0x8d9293, 2.2)
    ambientLightRef.current = ambient
    scene.add(ambient)
    const sun = new THREE.DirectionalLight(0xffe8c7, 3.2)
    sunLightRef.current = sun
    sun.position.set(-8, 18, 11)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = -23
    sun.shadow.camera.right = 23
    sun.shadow.camera.top = 23
    sun.shadow.camera.bottom = -23
    scene.add(sun)
    const floorMap = new Map<string, THREE.Mesh>()
    floorMapRef.current = floorMap
    roomDefinitions.forEach((room) => addRoom(scene, room, floorMap))
    const grid = new THREE.GridHelper(34, 34, 0x8f969c, 0xb5bbc0)
    grid.position.y = 0.12
    grid.visible = false
    gridRef.current = grid
    scene.add(grid)
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => {
          material.userData.viewBase = {
            transparent: material.transparent,
            opacity: material.opacity,
            depthWrite: material.depthWrite,
            wireframe: material.wireframe,
            color: material.color.getHex(),
            emissive: "emissive" in material ? material.emissive.getHex() : 0,
          }
        })
      }
    })

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshStandardMaterial({ color: 0xdfe0e3, roughness: 1 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.22
    ground.receiveShadow = true
    scene.add(ground)

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.setAttribute("aria-label", "可旋转查看的 3D 室内设计模型")
    renderer.domElement.setAttribute("role", "img")
    renderer.domElement.className = "room-canvas"
    host.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controlsRef.current = controls
    controls.enableDamping = true
    controls.dampingFactor = 0.075
    controls.minDistance = 10
    controls.maxDistance = 42
    controls.maxPolarAngle = Math.PI / 2.06
    controls.target.set(0, 0.4, 0)

    const resizeObserver = new ResizeObserver(() => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    })
    resizeObserver.observe(host)
    let frame = 0
    const animate = () => {
      frame = window.requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      controls.dispose()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Sprite || object instanceof THREE.Line) {
          object.geometry?.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => {
            if ("map" in material && material.map) material.map.dispose()
            material.dispose()
          })
        }
      })
      sceneRef.current = null
      cameraRef.current = null
      controlsRef.current = null
      ambientLightRef.current = null
      sunLightRef.current = null
      floorMapRef.current.clear()
      gridRef.current = null
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  useEffect(() => {
    const ambient = ambientLightRef.current
    const sun = sunLightRef.current
    if (!ambient || !sun) return
    ambient.intensity = lightsOn ? 1.45 + brightness * 0.008 : 0.45
    sun.intensity = lightsOn ? 1.1 + ambience * 0.021 : 0.35
  }, [lightsOn, brightness, ambience])

  useEffect(() => {
    const scene = sceneRef.current
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (!scene || !camera || !controls) return
    const [x, z] = activeRoom.center
    const isPlan = viewMode === "plan"
    const isWireframe = viewMode === "wireframe"
    const target = viewMode === "whole" ? new THREE.Vector3(0, 0.35, 0) : new THREE.Vector3(x, 0.35, z)
    controls.target.copy(target)
    scene.background = isPlan ? null : new THREE.Color("#e3e4e7")
    scene.fog = isPlan ? null : new THREE.Fog("#e3e4e7", 35, 72)
    if (isPlan) {
      camera.position.set(x + 0.02, 31, z + 0.01)
      camera.up.set(0, 0, -1)
      camera.fov = 34
    } else if (viewMode === "whole") {
      camera.position.set(0, 31, 35)
      camera.up.set(0, 1, 0)
      camera.fov = 47
    } else if (isWireframe) {
      camera.position.set(x + 15, 17, z + 17)
      camera.up.set(0, 1, 0)
      camera.fov = 42
    } else {
      camera.position.set(x + 8, 8.8, z + 9)
      camera.up.set(0, 1, 0)
      camera.fov = 42
    }
    if (gridRef.current) gridRef.current.visible = isPlan || isWireframe
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => {
        const base = material.userData.viewBase ?? { transparent: false, opacity: 1, depthWrite: true, wireframe: false, color: 0xffffff, emissive: 0 }
        const standardMaterial = material as THREE.MeshStandardMaterial
        material.wireframe = isWireframe
        material.transparent = isPlan || base.transparent
        material.opacity = isPlan ? base.opacity * 0.3 : base.opacity
        material.depthWrite = isPlan ? false : base.depthWrite
        standardMaterial.color.set(isWireframe ? 0x52666c : base.color)
        standardMaterial.emissive.set(isWireframe ? 0x000000 : base.emissive)
        material.needsUpdate = true
      })
    })
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    controls.update()
    floorMapRef.current.forEach((floor, id) => {
      const material = floor.material as THREE.MeshStandardMaterial
      const room = roomDefinitions.find((item) => item.id === id)
      if (!room) return
      material.color.set(isWireframe ? 0x52666c : id === activeRoom.id ? accentColor : room.color)
      material.emissive.set(!isWireframe && id === activeRoom.id ? accentColor : "#000000")
      material.emissiveIntensity = !isWireframe && id === activeRoom.id ? 0.045 : 0
    })
  }, [activeRoom, accentColor, viewMode])

  return (
    <div className="room-scene-host" ref={hostRef}>
      {sceneUnavailable && (
        <div className="scene-fallback" role="status">
          <div className="fallback-model" aria-hidden="true"><div /><div /><div /><div /></div>
          <strong>3D 预览暂不可用</strong>
          <span>请在支持 WebGL 的浏览器中查看空间模型</span>
        </div>
      )}
    </div>
  )
}

export { roomDefinitions }
