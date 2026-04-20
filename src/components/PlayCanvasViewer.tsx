import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js'
import type { BandId, Config, MaterialId, StoneId, StyleId } from '../types/configurator'

const MODEL_URL = '/Engagement%20Ring%20Configurator.glb'
const PEDESTAL_URL = '/pink_stone.glb'
const HERO_AZIMUTH = 0
const HERO_ELEVATION = 16
const STONE_AZIMUTH = 18
const STONE_ELEVATION = 20
const FIT_DISTANCE_MULTIPLIER = 1.05
const MIN_FIT_DISTANCE = 1.6

// ─── Exact node names confirmed from GLB hierarchy ────────────────────────────
// Basket (style) groups — direct children of the "Basket" node
const BASKET_NODES: Record<BasketGroupKey, string> = {
  classic: 'Solitair',        // classic / modern
  halo:    'Cushion_Halo',    // halo
  pear:    'Pear_Halo',       // vintage
}
// Ring (band) groups — direct children of the "Ring" node
const RING_NODES: Record<BandGroupKey, string> = {
  solitaire: 'Soli',
  alliance:  'Alliance',
  baguette:  'Baguette',
  pave:      'Pave',
  paveSide:  'Pave_Side',
}

// ─── Mesh classification patterns (confirmed against actual mesh names) ────────
// Center stone: Diamond_soli, Diamond_Pear, Diamond_Cushion_Square
const CENTER_STONE_RE = /^(diamond_soli|diamond_pear|diamond_cushion)/i
// Accent stones: diamond_side_*, GeoSphere*, pavedia*, dia\d+, brillant*
const ACCENT_STONE_RE = /^(diamond_side|geosphere|pavedia|dia\d|brillant)/i
// Metal: everything else — Chaton_soli*, object_*_Retopo, Ring2*, Torus*,
//        alliance_metal*, pavedia_metal*, Tube*, and the catch-all fallback

const BASKET_STYLE_MAP: Record<StyleId, BasketGroupKey> = {
  classic: 'classic',
  modern:  'classic',
  halo:    'halo',
  vintage: 'pear',
}

const BAND_KEY_MAP: Record<BandId, BandGroupKey> = {
  solitaire:  'solitaire',
  alliance:   'alliance',
  baguette:   'baguette',
  pave:       'pave',
  'pave-side':'paveSide',
}

const MATERIAL_SWATCHES: Record<MaterialId, string> = {
  'white-gold':  '#d9dde3',
  platinum:      '#e4e8ef',
  'yellow-gold': '#d8b471',
  'rose-gold':   '#cb9c92',
}

const STONE_SWATCHES: Record<StoneId, string> = {
  diamond:  '#f8fcff',
  emerald:  '#4b8d7a',
  ruby:     '#9e4352',
  sapphire: '#476ea4',
}

type BasketGroupKey = 'classic' | 'halo' | 'pear'
type BandGroupKey = 'alliance' | 'baguette' | 'pave' | 'paveSide' | 'solitaire'
type GroupMap<T extends string> = Record<T, THREE.Object3D | null>

interface ViewerFocus {
  product: THREE.Vector3
  centerStone: THREE.Vector3
  radius: number
  centerRadius: number
}

interface MaterialState {
  metal: THREE.MeshPhysicalMaterial | null
  accent: THREE.MeshPhysicalMaterial | null
  center: THREE.MeshPhysicalMaterial | null
}

interface SceneState {
  renderer: THREE.WebGLRenderer | null
  scene: THREE.Scene | null
  camera: THREE.PerspectiveCamera | null
  controls: OrbitControls | null
  productRoot: THREE.Group | null
  productModel: THREE.Object3D | null
  floor: THREE.Mesh | null
  animationFrame: number
  resizeObserver: ResizeObserver | null
  modelReady: boolean
  baseScale: number
  metalMeshes: THREE.Mesh[]
  accentStoneMeshes: THREE.Mesh[]
  centerStoneMeshes: THREE.Mesh[]
  basketGroups: GroupMap<BasketGroupKey>
  ringGroups: GroupMap<BandGroupKey>
  focus: ViewerFocus
  materials: MaterialState
  metalEnvMap: THREE.Texture | null
  gemEnvMap: THREE.Texture | null
  keyLight: THREE.DirectionalLight | null
}

interface PlayCanvasViewerProps {
  config: Config
  showShadows?: boolean
  onLoadingChange?: (loading: boolean) => void
  onLoadingProgress?: (progress: number) => void
  onProgress?: (progress: number) => void
  onReady?: () => void
}

export interface PlayCanvasViewerHandle {
  captureScreenshot: () => string | null
  toggleFullscreen: () => Promise<void>
  focusStone: () => void
  focusProduct: () => void
  replayIntro: () => void
  startRecording: (options: { format: 'webm' | 'mp4'; quality: number }, onFinish: () => void) => void
}

// ─── pure helpers ─────────────────────────────────────────────────────────────

const isMesh = (o: THREE.Object3D): o is THREE.Mesh =>
  'isMesh' in o && (o as THREE.Mesh).isMesh === true

const clampSizeScale = (size: number) => {
  const n = Number.parseFloat(String(size))
  if (Number.isNaN(n)) return 1
  return THREE.MathUtils.clamp(0.92 + (n - 6) * 0.03, 0.84, 1.14)
}

const updateMetalMaterial = (m: THREE.MeshPhysicalMaterial, hex: string) => {
  m.color.set(hex)
  m.metalness = 1
  m.roughness = 0.04
  m.envMapIntensity = 2.4
  m.clearcoat = 1.0
  m.clearcoatRoughness = 0.02
  m.needsUpdate = true
}

const updateStoneMaterial = (m: THREE.MeshPhysicalMaterial, hex: string, accent: boolean) => {
  m.color.set(hex)
  m.metalness = 0
  m.roughness = 0
  m.transmission = accent ? 0 : 1
  m.transparent = !accent
  m.opacity = 1
  m.ior = 2.5
  m.thickness = accent ? 0 : 1.4
  m.envMapIntensity = accent ? 2.8 : 2.4
  m.clearcoat = 1
  m.clearcoatRoughness = 0
  m.attenuationDistance = accent ? Infinity : 1.2
  m.attenuationColor.set('#ffffff')
  m.specularIntensity = 2.5
  m.specularColor.set('#ffffff')
  m.needsUpdate = true
}

const applySharedMaterial = (meshes: THREE.Mesh[], mat: THREE.Material) => {
  for (const m of meshes) m.material = mat
}

const isHierarchyVisible = (o: THREE.Object3D) => {
  let cur: THREE.Object3D | null = o
  while (cur) { if (!cur.visible) return false; cur = cur.parent }
  return true
}

const computeVisibleBounds = (root: THREE.Object3D) => {
  const bounds = new THREE.Box3()
  const tmp = new THREE.Box3()
  root.updateWorldMatrix(true, true)
  root.traverseVisible((node) => {
    if (!isMesh(node) || !node.geometry) return
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox()
    if (!node.geometry.boundingBox) return
    tmp.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld)
    bounds.union(tmp)
  })
  return bounds.isEmpty() ? new THREE.Box3().setFromObject(root) : bounds
}

const setOrbitView = (
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  target: THREE.Vector3,
  distance: number,
  azimuthDeg = HERO_AZIMUTH,
  elevationDeg = HERO_ELEVATION,
) => {
  const phi = THREE.MathUtils.degToRad(90 - elevationDeg)
  const theta = THREE.MathUtils.degToRad(azimuthDeg)
  camera.position.set(
    distance * Math.sin(phi) * Math.sin(theta) + target.x,
    distance * Math.cos(phi) + target.y,
    distance * Math.sin(phi) * Math.cos(theta) + target.z,
  )
  controls.target.copy(target)
  controls.update()
}

const retargetOrbit = (
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  nextTarget: THREE.Vector3,
) => {
  const delta = new THREE.Vector3().subVectors(nextTarget, controls.target)
  camera.position.add(delta)
  controls.target.copy(nextTarget)
  controls.update()
}

const getFitDistance = (camera: THREE.PerspectiveCamera, bounds: THREE.Box3) => {
  const sphere = bounds.getBoundingSphere(new THREE.Sphere())
  const vFov = THREE.MathUtils.degToRad(camera.fov)
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(camera.aspect, 0.001))
  const limitingHalfFov = Math.min(vFov / 2, hFov / 2)
  return (sphere.radius / Math.sin(limitingHalfFov)) * 1.08
}

const centerModel = (model: THREE.Object3D) => {
  model.updateWorldMatrix(true, true)
  let bounds = computeVisibleBounds(model)
  const c = bounds.getCenter(new THREE.Vector3())
  model.position.x -= c.x
  model.position.z -= c.z
  model.updateWorldMatrix(true, true)
  bounds = computeVisibleBounds(model)
  model.position.y -= bounds.min.y
  model.updateWorldMatrix(true, true)
  return computeVisibleBounds(model)
}

// ─── mesh collection ──────────────────────────────────────────────────────────

const collectMeshes = (root: THREE.Object3D) => {
  const centerStoneMeshes: THREE.Mesh[] = []
  const accentStoneMeshes: THREE.Mesh[] = []
  const metalMeshes: THREE.Mesh[] = []

  root.traverse((node) => {
    if (!isMesh(node)) return
    const name = node.name ?? ''
    if (CENTER_STONE_RE.test(name)) { centerStoneMeshes.push(node); return }
    if (ACCENT_STONE_RE.test(name)) { accentStoneMeshes.push(node); return }
    metalMeshes.push(node)
  })

  return { centerStoneMeshes, accentStoneMeshes, metalMeshes }
}

// ─── appearance ───────────────────────────────────────────────────────────────

const syncAppearance = (state: SceneState, config: Config) => {
  if (!state.modelReady) return

  const metalHex  = MATERIAL_SWATCHES[config.material]
  const centerHex = STONE_SWATCHES[config.stone]

  // Always create materials on first call
  if (!state.materials.metal)  state.materials.metal  = new THREE.MeshPhysicalMaterial()
  if (!state.materials.accent) state.materials.accent = new THREE.MeshPhysicalMaterial()
  if (!state.materials.center) state.materials.center = new THREE.MeshPhysicalMaterial()

  // Update properties
  updateMetalMaterial(state.materials.metal, metalHex)
  updateStoneMaterial(state.materials.accent, '#ffffff', true)
  updateStoneMaterial(state.materials.center, centerHex, false)

  // Assign dedicated env maps per material type (override scene.environment)
  state.materials.metal.envMap  = state.metalEnvMap
  state.materials.accent.envMap = state.gemEnvMap
  state.materials.center.envMap = state.gemEnvMap
  state.materials.metal.needsUpdate  = true
  state.materials.accent.needsUpdate = true
  state.materials.center.needsUpdate = true

  // Always re-apply to ALL meshes — visibility changes (basket/ring swaps) can
  // bring new meshes into view that were never assigned these material instances.
  applySharedMaterial(state.metalMeshes,       state.materials.metal)
  applySharedMaterial(state.accentStoneMeshes, state.materials.accent)
  applySharedMaterial(state.centerStoneMeshes, state.materials.center)
}

// ─── group visibility ─────────────────────────────────────────────────────────

const applyGroupVisibility = (state: SceneState, config: Config) => {
  if (!state.modelReady) return

  const targetBasket = BASKET_STYLE_MAP[config.style]
  const targetBand   = BAND_KEY_MAP[config.band]

  for (const key of Object.keys(state.basketGroups) as BasketGroupKey[]) {
    const g = state.basketGroups[key]
    if (g) g.visible = key === targetBasket
  }

  for (const key of Object.keys(state.ringGroups) as BandGroupKey[]) {
    const g = state.ringGroups[key]
    if (g) g.visible = key === targetBand
  }
}

// ─── full sync ────────────────────────────────────────────────────────────────

const syncAll = (state: SceneState, config: Config, recenterCamera: boolean) => {
  if (!state.modelReady || !state.productModel || !state.camera || !state.controls) return

  syncAppearance(state, config)

  state.productModel.scale.setScalar(state.baseScale * clampSizeScale(config.size))

  applyGroupVisibility(state, config)

  const bounds = centerModel(state.productModel)
  const productCenter = bounds.getCenter(new THREE.Vector3())
  const visibleStone  = state.centerStoneMeshes.find(isHierarchyVisible) ?? state.centerStoneMeshes[0]
  const stoneBounds   = visibleStone ? new THREE.Box3().setFromObject(visibleStone) : bounds

  state.focus = {
    product:     productCenter,
    centerStone: stoneBounds.getCenter(new THREE.Vector3()),
    radius:      Math.max(MIN_FIT_DISTANCE, getFitDistance(state.camera, bounds) * FIT_DISTANCE_MULTIPLIER),
    centerRadius:Math.max(1.35, getFitDistance(state.camera, stoneBounds) * 1.45),
  }

  if (recenterCamera) {
    setOrbitView(state.camera, state.controls, state.focus.product, state.focus.radius)
  } else {
    // Keep the latest active model centered after style/band/stone swaps
    // while preserving the user's current orbit angle and zoom distance.
    retargetOrbit(state.camera, state.controls, state.focus.product)
  }
}

// ─── component ────────────────────────────────────────────────────────────────

export const PlayCanvasViewer = forwardRef<PlayCanvasViewerHandle, PlayCanvasViewerProps>(
  function PlayCanvasViewer({ config, showShadows = false, onLoadingChange, onLoadingProgress, onProgress, onReady }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null)

    const latestConfigRef = useRef(config)
    latestConfigRef.current = config

    const prevConfigRef = useRef(config)

    const sceneRef = useRef<SceneState>({
      renderer: null, scene: null, camera: null, controls: null,
      productRoot: null, productModel: null, floor: null,
      animationFrame: 0, resizeObserver: null,
      modelReady: false, baseScale: 1,
      metalMeshes: [], accentStoneMeshes: [], centerStoneMeshes: [],
      basketGroups: { classic: null, halo: null, pear: null },
      ringGroups: { alliance: null, baguette: null, pave: null, paveSide: null, solitaire: null },
      focus: { product: new THREE.Vector3(), centerStone: new THREE.Vector3(), radius: MIN_FIT_DISTANCE, centerRadius: 1.4 },
      materials: { metal: null, accent: null, center: null },
      metalEnvMap: null, gemEnvMap: null, keyLight: null,
    })

    useImperativeHandle(ref, () => ({
      captureScreenshot: () => sceneRef.current.renderer?.domElement.toDataURL('image/png') ?? null,

      toggleFullscreen: async () => {
        const el = mountRef.current
        if (!el) return
        if (document.fullscreenElement) { await document.exitFullscreen(); return }
        if (el.requestFullscreen) await el.requestFullscreen()
      },

      focusStone: () => {
        const { camera, controls, focus } = sceneRef.current
        if (!camera || !controls) return
        setOrbitView(camera, controls, focus.centerStone, focus.centerRadius, STONE_AZIMUTH, STONE_ELEVATION)
      },

      focusProduct: () => {
        const { camera, controls, focus } = sceneRef.current
        if (!camera || !controls) return
        setOrbitView(camera, controls, focus.product, focus.radius)
      },

      replayIntro: () => {
        syncAll(sceneRef.current, latestConfigRef.current, true)
      },

      startRecording: (options: { format: 'webm' | 'mp4'; quality: number }, onFinish: () => void) => {
        const renderer = sceneRef.current.renderer
        if (!renderer) { onFinish(); return }
        
        const canvas = renderer.domElement as any
        if (!canvas.captureStream) {
          console.error("captureStream not supported")
          onFinish()
          return
        }

        const stream = canvas.captureStream(30)
        
        const ext = options.format === 'mp4' ? 'mp4' : 'webm'
        const baseMime = options.format === 'mp4' 
          ? 'video/mp4; codecs="avc1.42E01E"' 
          : 'video/webm; codecs=vp9'
        
        const recOptions = { mimeType: baseMime, videoBitsPerSecond: options.quality }
        
        let recorder: MediaRecorder
        try {
          recorder = new MediaRecorder(stream, recOptions)
        } catch (e) {
          try {
             recorder = new MediaRecorder(stream, { mimeType: `video/${ext}`, videoBitsPerSecond: options.quality })
          } catch(e2) {
             recorder = new MediaRecorder(stream, { videoBitsPerSecond: options.quality }) 
          }
        }

        const chunks: BlobPart[] = []
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data)
        }

        recorder.onstop = () => {
          const finalMime = recorder.mimeType || `video/${ext}`
          const finalExt = finalMime.includes('mp4') ? 'mp4' : 'webm'

          const blob = new Blob(chunks, { type: finalMime })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.style.display = 'none'
          a.href = url
          a.download = `jewelry_presentation_${new Date().getTime()}.${finalExt}`
          document.body.appendChild(a)
          a.click()
          setTimeout(() => {
            URL.revokeObjectURL(url)
            document.body.removeChild(a)
          }, 100)
          onFinish()
        }

        recorder.start()
        
        setTimeout(() => {
          if (recorder.state === 'recording') recorder.stop()
        }, 9000)
      },
    }), [])

    // ── scene setup ───────────────────────────────────────────────────────────
    useEffect(() => {
      const mount = mountRef.current
      if (!mount) return undefined

      onLoadingChange?.(true)
      onLoadingProgress?.(8)
      onProgress?.(8)

      const scene = new THREE.Scene()

      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
      // Transparent canvas so app-level CSS background (including gradients) shows through.
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
      renderer.setClearColor(0x000000, 0)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.0
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))

      const pmremGenerator = new THREE.PMREMGenerator(renderer)
      pmremGenerator.compileEquirectangularShader()

      new HDRLoader().load('/Env%20Metal%20001.hdr', (hdr) => {
        hdr.mapping = THREE.EquirectangularReflectionMapping
        const envMap = pmremGenerator.fromEquirectangular(hdr).texture
        hdr.dispose()
        sceneRef.current.metalEnvMap = envMap
        if (sceneRef.current.modelReady) {
          syncAll(sceneRef.current, latestConfigRef.current, false)
        }
      })

      new EXRLoader().load('/iJewel3D%20Gem%20002.exr', (exr) => {
        exr.mapping = THREE.EquirectangularReflectionMapping
        const envMap = pmremGenerator.fromEquirectangular(exr).texture
        exr.dispose()
        sceneRef.current.gemEnvMap = envMap
        if (sceneRef.current.modelReady) {
          syncAll(sceneRef.current, latestConfigRef.current, false)
        }
      })

      mount.innerHTML = ''
      mount.appendChild(renderer.domElement)

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.08
      controls.enablePan = false
      controls.minDistance = 1.2
      controls.maxDistance = 9
      controls.minPolarAngle = THREE.MathUtils.degToRad(54)
      controls.maxPolarAngle = THREE.MathUtils.degToRad(104)

      const ambient = new THREE.HemisphereLight('#ffffff', '#ebe7df', 0.55)
      scene.add(ambient)

      const keyLight = new THREE.DirectionalLight('#ffffff', 1.8)
      keyLight.position.set(4.4, 7.2, 6)
      keyLight.castShadow = showShadows
      keyLight.shadow.mapSize.set(2048, 2048)
      keyLight.shadow.camera.near = 0.5
      keyLight.shadow.camera.far = 15
      keyLight.shadow.camera.left = -5; keyLight.shadow.camera.right = 5
      keyLight.shadow.camera.top = 5; keyLight.shadow.camera.bottom = -5
      keyLight.shadow.bias = -0.0005
      keyLight.shadow.radius = 4
      scene.add(keyLight)

      const rimLight = new THREE.DirectionalLight('#fff6ea', 0.5)
      rimLight.position.set(-5.2, 3.4, -4.2)
      scene.add(rimLight)

      const fillLight = new THREE.DirectionalLight('#f3f7ff', 0.35)
      fillLight.position.set(0, 5.4, 8.4)
      scene.add(fillLight)

      const sparkleLight = new THREE.PointLight('#ffffff', 6, 8, 2)
      sparkleLight.position.set(0.4, 1.9, 1.25)
      scene.add(sparkleLight)

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(20, 20),
        new THREE.ShadowMaterial({ color: '#2a2a2a', opacity: 0.35, transparent: true }),
      )
      floor.rotation.x = -Math.PI / 2
      floor.position.y = -0.22 // Dropped floor below the pedestal
      floor.receiveShadow = true
      scene.add(floor)

      // ── Pink Stone Pedestal ────────────────────────────────────────────────
      const pedestalGroup = new THREE.Group()
      scene.add(pedestalGroup)

      const pedestalMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e8dad8'), // Warm pink cream
        roughness: 0.75,
        metalness: 0.02,
        clearcoat: 0.1,
        clearcoatRoughness: 0.8,
        envMapIntensity: 0.6,
      })

      new GLTFLoader().load(PEDESTAL_URL, (gltf) => {
        const pedestal = gltf.scene
        pedestal.traverse((node) => {
          if (!isMesh(node)) return
          node.castShadow = true
          node.receiveShadow = true
          node.material = pedestalMat
        })
        
        // Scale and position the rough stone below the floating ring
        pedestal.scale.setScalar(0.65)
        pedestal.position.set(0, -0.3, 0)
        
        pedestalGroup.add(pedestal)
      })

      const productRoot = new THREE.Group()
      scene.add(productRoot)

      const resize = () => {
        const w = mount.clientWidth || 1
        const h = mount.clientHeight || 1
        renderer.setSize(w, h)
        camera.aspect = w / h
        camera.updateProjectionMatrix()

        // Keep framing correct across device sizes/orientation changes.
        if (sceneRef.current.modelReady) {
          syncAll(sceneRef.current, latestConfigRef.current, true)
        }
      }
      resize()
      const resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(mount)

      sceneRef.current = {
        ...sceneRef.current,
        renderer, scene, camera, controls, productRoot, floor, resizeObserver, keyLight,
      }

      setOrbitView(camera, controls, new THREE.Vector3(0, 0.35, 0), 4)

      // ── GLB load ────────────────────────────────────────────────────────────
      const dracoLoader = new DRACOLoader()
      dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/')
      const loader = new GLTFLoader()
      loader.setDRACOLoader(dracoLoader)

      loader.load(
        MODEL_URL,
        (gltf: GLTF) => {
          onLoadingProgress?.(76)
          onProgress?.(76)

          const model = gltf.scene
          model.rotation.set(0, 0, 0)

          model.traverse((node) => {
            if (!isMesh(node)) return
            node.castShadow = true
            node.receiveShadow = true
            node.frustumCulled = false
            const mats = Array.isArray(node.material) ? node.material : [node.material]
            mats.forEach((mat: THREE.Material) => { mat.side = THREE.FrontSide })
          })

          productRoot.add(model)

          // ── resolve groups using exact known node names ──────────────────────
          // The GLB structure is: Scene > Scene_1 > Basket / Ring
          const sceneNode  = model.getObjectByName('Scene_1') ?? model
          const basketRoot = sceneNode.getObjectByName('Basket')
          const ringRoot   = sceneNode.getObjectByName('Ring')

          // Build groups by looking up the exact child names we confirmed
          const findChild = (parent: THREE.Object3D | undefined, name: string) =>
            parent?.children.find((c) => c.name === name) ?? null

          const basketGroups: GroupMap<BasketGroupKey> = {
            classic: findChild(basketRoot, BASKET_NODES.classic),
            halo:    findChild(basketRoot, BASKET_NODES.halo),
            pear:    findChild(basketRoot, BASKET_NODES.pear),
          }

          const ringGroups: GroupMap<BandGroupKey> = {
            solitaire: findChild(ringRoot, RING_NODES.solitaire),
            alliance:  findChild(ringRoot, RING_NODES.alliance),
            baguette:  findChild(ringRoot, RING_NODES.baguette),
            pave:      findChild(ringRoot, RING_NODES.pave),
            paveSide:  findChild(ringRoot, RING_NODES.paveSide),
          }

          // ── normalise base scale ─────────────────────────────────────────────
          const rawBounds = computeVisibleBounds(model)
          const rawSize   = rawBounds.getSize(new THREE.Vector3())
          const rawCenter = rawBounds.getCenter(new THREE.Vector3())
          const baseScale = 2.0 / Math.max(rawSize.x, rawSize.y, rawSize.z || 1)
          model.scale.setScalar(baseScale)
          model.position.sub(rawCenter.multiplyScalar(baseScale))

          // ── collect meshes AFTER scale is set, groups are known ─────────────
          const { centerStoneMeshes, accentStoneMeshes, metalMeshes } = collectMeshes(model)

          // ── commit everything at once ────────────────────────────────────────
          sceneRef.current = {
            ...sceneRef.current,
            productModel: model,
            baseScale,
            centerStoneMeshes,
            accentStoneMeshes,
            metalMeshes,
            basketGroups,
            ringGroups,
            modelReady: true,
          }

          // Apply the config that was active when loading finished
          syncAll(sceneRef.current, latestConfigRef.current, true)

          onLoadingProgress?.(100)
          onProgress?.(100)
          onLoadingChange?.(false)
          onReady?.()
        },
        (event: ProgressEvent<EventTarget>) => {
          if (!event.total) return
          const p = Math.round((event.loaded / event.total) * 62) + 14
          onLoadingProgress?.(p)
          onProgress?.(p)
        },
        (error: unknown) => {
          console.error('[Viewer] Failed to load model:', error)
          onLoadingChange?.(false)
        },
      )

      const renderLoop = (time: number) => {
        sceneRef.current.animationFrame = requestAnimationFrame(renderLoop)
        
        // Elegant floating/hover animation
        if (sceneRef.current.modelReady) {
          productRoot.position.y = Math.sin(time * 0.0015) * 0.04
        }
        
        controls.update()
        renderer.render(scene, camera)
      }
      sceneRef.current.animationFrame = requestAnimationFrame(renderLoop)

      return () => {
        const s = sceneRef.current
        cancelAnimationFrame(s.animationFrame)
        s.resizeObserver?.disconnect()
        controls.dispose()
        dracoLoader.dispose()
        pmremGenerator.dispose()
        s.metalEnvMap?.dispose()
        s.gemEnvMap?.dispose()
        s.materials.metal?.dispose()
        s.materials.accent?.dispose()
        s.materials.center?.dispose()
        productRoot.traverse((node) => { if (isMesh(node)) node.geometry?.dispose() })
        renderer.dispose()
        scene.clear()
        mount.innerHTML = ''
        sceneRef.current = {
          renderer: null, scene: null, camera: null, controls: null,
          productRoot: null, productModel: null, floor: null,
          animationFrame: 0, resizeObserver: null,
          modelReady: false, baseScale: 1,
          metalMeshes: [], accentStoneMeshes: [], centerStoneMeshes: [],
          basketGroups: { classic: null, halo: null, pear: null },
          ringGroups: { alliance: null, baguette: null, pave: null, paveSide: null, solitaire: null },
          focus: { product: new THREE.Vector3(), centerStone: new THREE.Vector3(), radius: MIN_FIT_DISTANCE, centerRadius: 1.4 },
          materials: { metal: null, accent: null, center: null },
          metalEnvMap: null, gemEnvMap: null, keyLight: null,
        }
      }
    }, [onLoadingChange, onLoadingProgress, onProgress, onReady])

    // ── shadow effect ─────────────────────────────────────────────────────────
    useEffect(() => {
      if (sceneRef.current.keyLight) {
        sceneRef.current.keyLight.castShadow = showShadows
      }
    }, [showShadows])

    // ── config effect ─────────────────────────────────────────────────────────
    useEffect(() => {
      const recenter = prevConfigRef.current.size !== config.size
      prevConfigRef.current = config

      const canvas = mountRef.current?.querySelector('canvas')
      if (canvas) {
        // Instantly drop opacity and add blur
        canvas.style.transition = 'none'
        canvas.style.opacity = '0.3'
        canvas.style.filter = 'blur(8px)'

        // Wait one frame to apply the CSS tweak, then sync 3D model and transition back
        requestAnimationFrame(() => {
          syncAll(sceneRef.current, config, recenter)
          requestAnimationFrame(() => {
            canvas.style.transition = 'opacity 0.35s ease-out, filter 0.35s ease-out'
            canvas.style.opacity = '1'
            canvas.style.filter = 'blur(0px)'
          })
        })
      } else {
        syncAll(sceneRef.current, config, recenter)
      }
    }, [config])

    return <div ref={mountRef} className="viewer-root" />
  },
)

export default PlayCanvasViewer
