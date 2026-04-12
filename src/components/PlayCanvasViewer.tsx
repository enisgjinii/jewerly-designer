import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { BandId, Config, MaterialId, StoneId, StyleId } from '../types/configurator'

const MODEL_URL = '/Engagement%20Ring%20Configurator.glb'
const HERO_AZIMUTH = 28
const HERO_ELEVATION = 16
const STONE_AZIMUTH = 18
const STONE_ELEVATION = 20
const FIT_DISTANCE_MULTIPLIER = 1.72
const MIN_FIT_DISTANCE = 3.2
const PART_SWAP_DURATION_MS = 260
const INTRO_DURATION_MS = 1750
const INTRO_START_SCALE = 0.82
const INTRO_START_ROTATION = { x: -0.38, y: 0.62, z: 0.14 }
const INTRO_SHADOW_OPACITY = 0.18

const CENTER_STONE_NAME = /(diamond_soli|diamond_pear|diamond_cushion|center|main|solitaire)/i
const ACCENT_STONE_NAME = /(brillant|geosphere|pavedia|dia(?!mond_soli|mond_pear|mond_cushion)|accent|side)/i
const METAL_NAME = /(ring|basket|chaton|metal|body|band|shank|halo|solitair|pear_halo|cushion_halo)/i

const BASKET_STYLE_MAP: Record<StyleId, BasketGroupKey> = {
  classic: 'classic',
  modern: 'classic',
  halo: 'halo',
  vintage: 'pear',
}

const BAND_KEY_MAP: Record<BandId, BandGroupKey> = {
  solitaire: 'solitaire',
  alliance: 'alliance',
  baguette: 'baguette',
  pave: 'pave',
  'pave-side': 'paveSide',
}

const MATERIAL_SWATCHES: Record<MaterialId, string> = {
  'white-gold': '#d9dde3',
  platinum: '#e4e8ef',
  'yellow-gold': '#d8b471',
  'rose-gold': '#cb9c92',
}

const STONE_SWATCHES: Record<StoneId, string> = {
  diamond: '#f8fcff',
  emerald: '#4b8d7a',
  ruby: '#9e4352',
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

interface IntroAnimationState {
  startTime: number
  duration: number
  offsetY: number
  startScale: number
  startRotationX: number
  startRotationY: number
  startRotationZ: number
}

interface PartSwapAnimation {
  startTime: number
  duration: number
  from: THREE.Object3D | null
  to: THREE.Object3D | null
}

interface CameraIntroAnimation {
  startTime: number
  duration: number
  startPosition: THREE.Vector3
  endPosition: THREE.Vector3
  startTarget: THREE.Vector3
  endTarget: THREE.Vector3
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
  introAnimation: IntroAnimationState | null
  cameraIntroAnimation: CameraIntroAnimation | null
  basketSwap: PartSwapAnimation | null
  ringSwap: PartSwapAnimation | null
  activeBasketKey: BasketGroupKey
  activeBandKey: BandGroupKey
  baseScale: number
  metalMeshes: THREE.Mesh[]
  accentStoneMeshes: THREE.Mesh[]
  centerStoneMeshes: THREE.Mesh[]
  basketGroups: GroupMap<BasketGroupKey>
  ringGroups: GroupMap<BandGroupKey>
  focus: ViewerFocus
  materials: MaterialState
}

interface PlayCanvasViewerProps {
  config: Config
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
}

const createEmptyBasketGroups = (): GroupMap<BasketGroupKey> => ({
  classic: null,
  halo: null,
  pear: null,
})

const createEmptyRingGroups = (): GroupMap<BandGroupKey> => ({
  alliance: null,
  baguette: null,
  pave: null,
  paveSide: null,
  solitaire: null,
})

const isMeshObject = (object: THREE.Object3D): object is THREE.Mesh =>
  'isMesh' in object && (object as THREE.Mesh).isMesh === true

const clampSizeScale = (size: number) => {
  const numeric = Number.parseFloat(String(size))
  if (Number.isNaN(numeric)) return 1
  return THREE.MathUtils.clamp(0.92 + (numeric - 6) * 0.03, 0.84, 1.14)
}

const updateMetalMaterial = (material: THREE.MeshPhysicalMaterial, hex: string) => {
  material.color.set(hex)
  material.metalness = 0.92
  material.roughness = 0.18
  material.envMapIntensity = 2.15
  material.clearcoat = 1
  material.clearcoatRoughness = 0.05
  material.needsUpdate = true
}

const updateStoneMaterial = (material: THREE.MeshPhysicalMaterial, hex: string, accent: boolean) => {
  material.color.set(hex)
  material.metalness = 0
  material.roughness = accent ? 0.015 : 0
  material.transmission = accent ? 0.94 : 1
  material.transparent = true
  material.opacity = 1
  material.ior = 2.42
  material.thickness = accent ? 0.6 : 1.4
  material.envMapIntensity = accent ? 2.15 : 2.85
  material.clearcoat = 1
  material.clearcoatRoughness = 0
  material.attenuationDistance = accent ? 0.75 : 1.2
  material.attenuationColor.set(hex)
  material.specularIntensity = 1
  material.needsUpdate = true
}

const createMetalMaterial = (hex: string) => {
  const material = new THREE.MeshPhysicalMaterial()
  updateMetalMaterial(material, hex)
  return material
}

const createStoneMaterial = (hex: string, accent = false) => {
  const material = new THREE.MeshPhysicalMaterial()
  updateStoneMaterial(material, hex, accent)
  return material
}

const applySharedMaterial = (meshes: THREE.Mesh[], material: THREE.Material) => {
  meshes.forEach((mesh) => {
    mesh.material = material
  })
}

const isHierarchyVisible = (object: THREE.Object3D) => {
  let current: THREE.Object3D | null = object

  while (current) {
    if (current.visible === false) return false
    current = current.parent
  }

  return true
}

const computeVisibleBounds = (root: THREE.Object3D) => {
  const bounds = new THREE.Box3()
  const meshBounds = new THREE.Box3()

  root.updateWorldMatrix(true, true)
  root.traverseVisible((node: THREE.Object3D) => {
    if (!isMeshObject(node) || !node.geometry) return
    if (!node.geometry.boundingBox) {
      node.geometry.computeBoundingBox()
    }
    if (!node.geometry.boundingBox) return
    meshBounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld)
    bounds.union(meshBounds)
  })

  return bounds.isEmpty() ? new THREE.Box3().setFromObject(root) : bounds
}

const setOrbitView = (
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  target: THREE.Vector3,
  distance: number,
  azimuthDeg = 26,
  elevationDeg = 14,
) => {
  const phi = THREE.MathUtils.degToRad(90 - elevationDeg)
  const theta = THREE.MathUtils.degToRad(azimuthDeg)
  const position = new THREE.Vector3(
    distance * Math.sin(phi) * Math.sin(theta),
    distance * Math.cos(phi),
    distance * Math.sin(phi) * Math.cos(theta),
  ).add(target)

  camera.position.copy(position)
  controls.target.copy(target)
  controls.update()
}

const getFitDistanceForBounds = (camera: THREE.PerspectiveCamera, bounds: THREE.Box3) => {
  const sphere = bounds.getBoundingSphere(new THREE.Sphere())
  const fov = THREE.MathUtils.degToRad(camera.fov)
  return (sphere.radius / Math.sin(fov / 2)) * 1.08
}

const normalizeModelPlacement = (model: THREE.Object3D) => {
  let bounds = computeVisibleBounds(model)
  const center = bounds.getCenter(new THREE.Vector3())

  model.position.x -= center.x
  model.position.z -= center.z
  model.updateWorldMatrix(true, true)

  bounds = computeVisibleBounds(model)
  model.position.y -= bounds.min.y
  model.updateWorldMatrix(true, true)

  return computeVisibleBounds(model)
}

const normalizeToken = (value: string | undefined | null) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')

const buildNamedChildMap = (group: THREE.Object3D | undefined) => {
  if (!group) return {} as Record<string, THREE.Object3D>

  return group.children.reduce<Record<string, THREE.Object3D>>((accumulator, child: THREE.Object3D) => {
    const key = normalizeToken(child.name)
    if (key) accumulator[key] = child
    return accumulator
  }, {})
}

const resolveGroupByAliases = (childMap: Record<string, THREE.Object3D>, aliases: string[]) => {
  for (const alias of aliases) {
    const target = childMap[normalizeToken(alias)]
    if (target) return target
  }

  return null
}

const ensureBaseTransform = (group: THREE.Object3D | null) => {
  if (!group) return

  if (!group.userData.__baseScale) {
    group.userData.__baseScale = group.scale.clone()
  }

  if (!group.userData.__baseRotation) {
    group.userData.__baseRotation = group.rotation.clone()
  }
}

const setGroupScaleFactor = (group: THREE.Object3D | null, factor: number) => {
  if (!group) return
  ensureBaseTransform(group)
  const baseScale = group.userData.__baseScale as THREE.Vector3
  group.scale.copy(baseScale).multiplyScalar(factor)
}

const setGroupRotationYOffset = (group: THREE.Object3D | null, offset: number) => {
  if (!group) return
  ensureBaseTransform(group)
  const baseRotation = group.userData.__baseRotation as THREE.Euler
  group.rotation.set(baseRotation.x, baseRotation.y + offset, baseRotation.z)
}

const resetGroupTransform = (group: THREE.Object3D | null) => {
  if (!group) return
  ensureBaseTransform(group)
  const baseScale = group.userData.__baseScale as THREE.Vector3
  const baseRotation = group.userData.__baseRotation as THREE.Euler
  group.scale.copy(baseScale)
  group.rotation.set(baseRotation.x, baseRotation.y, baseRotation.z)
}

const startPartSwap = (
  state: SceneState,
  kind: 'basket' | 'ring',
  from: THREE.Object3D | null,
  to: THREE.Object3D | null,
) => {
  if (from === to) {
    if (to) {
      to.visible = true
      resetGroupTransform(to)
    }
    if (kind === 'basket') state.basketSwap = null
    else state.ringSwap = null
    return
  }

  if (from) {
    from.visible = true
    ensureBaseTransform(from)
  }

  if (to) {
    to.visible = true
    ensureBaseTransform(to)
    setGroupScaleFactor(to, 1.055)
    setGroupRotationYOffset(to, 0.08)
  }

  const swap: PartSwapAnimation = {
    startTime: performance.now(),
    duration: PART_SWAP_DURATION_MS,
    from,
    to,
  }

  if (kind === 'basket') {
    state.basketSwap = swap
  } else {
    state.ringSwap = swap
  }
}

const updatePartSwap = (state: SceneState, kind: 'basket' | 'ring', time: number) => {
  const swap = kind === 'basket' ? state.basketSwap : state.ringSwap
  if (!swap) return

  const progress = THREE.MathUtils.clamp((time - swap.startTime) / swap.duration, 0, 1)
  const eased = easeOutCubic(progress)

  if (swap.from) {
    setGroupScaleFactor(swap.from, THREE.MathUtils.lerp(1, 0.955, eased))
    setGroupRotationYOffset(swap.from, THREE.MathUtils.lerp(0, -0.05, eased))
  }

  if (swap.to) {
    setGroupScaleFactor(swap.to, THREE.MathUtils.lerp(1.055, 1, eased))
    setGroupRotationYOffset(swap.to, THREE.MathUtils.lerp(0.08, 0, eased))
  }

  if (progress >= 1) {
    if (swap.from && swap.from !== swap.to) {
      resetGroupTransform(swap.from)
      swap.from.visible = false
    }

    if (swap.to) {
      resetGroupTransform(swap.to)
      swap.to.visible = true
    }

    if (kind === 'basket') {
      state.basketSwap = null
    } else {
      state.ringSwap = null
    }
  }
}

const easeOutCubic = (value: number) => 1 - Math.pow(1 - value, 3)

const easeOutBack = (value: number) => {
  const c1 = 1.70158
  const c3 = c1 + 1

  return 1 + c3 * Math.pow(value - 1, 3) + c1 * Math.pow(value - 1, 2)
}

const updateIntroAnimation = (state: SceneState, time: number) => {
  const intro = state.introAnimation
  const productRoot = state.productRoot
  if (!intro || !productRoot) return

  const progress = THREE.MathUtils.clamp((time - intro.startTime) / intro.duration, 0, 1)
  const motionProgress = easeOutBack(progress)
  const rotationProgress = easeOutCubic(progress)

  productRoot.position.y = THREE.MathUtils.lerp(intro.offsetY, 0, motionProgress)

  const scale = THREE.MathUtils.lerp(intro.startScale, 1, motionProgress)
  productRoot.scale.setScalar(scale)

  productRoot.rotation.x = THREE.MathUtils.lerp(intro.startRotationX, 0, rotationProgress)
  productRoot.rotation.y = THREE.MathUtils.lerp(intro.startRotationY, 0, rotationProgress)
  productRoot.rotation.z = THREE.MathUtils.lerp(intro.startRotationZ, 0, rotationProgress)

  if (state.floor && !Array.isArray(state.floor.material)) {
    const floorMaterial = state.floor.material as THREE.ShadowMaterial
    floorMaterial.opacity = THREE.MathUtils.lerp(0.02, INTRO_SHADOW_OPACITY, rotationProgress)
  }

  const cameraIntro = state.cameraIntroAnimation
  if (cameraIntro && state.camera && state.controls) {
    const cameraProgress = THREE.MathUtils.clamp(
      (time - cameraIntro.startTime) / cameraIntro.duration,
      0,
      1,
    )
    const cameraEase = easeOutCubic(cameraProgress)

    state.camera.position.lerpVectors(
      cameraIntro.startPosition,
      cameraIntro.endPosition,
      cameraEase,
    )
    state.controls.target.lerpVectors(
      cameraIntro.startTarget,
      cameraIntro.endTarget,
      cameraEase,
    )
    state.controls.update()

    if (cameraProgress >= 1) {
      state.cameraIntroAnimation = null
    }
  }

  if (progress >= 1) {
    productRoot.position.y = 0
    productRoot.scale.setScalar(1)
    productRoot.rotation.set(0, 0, 0)

    if (state.floor && !Array.isArray(state.floor.material)) {
      const floorMaterial = state.floor.material as THREE.ShadowMaterial
      floorMaterial.opacity = INTRO_SHADOW_OPACITY
    }

    if (state.controls && !state.cameraIntroAnimation) {
      state.controls.enabled = true
    }

    state.introAnimation = null
  }
}

const startIntroAnimation = (state: SceneState, bounds: THREE.Box3) => {
  const productRoot = state.productRoot
  if (!productRoot) return

  const size = bounds.getSize(new THREE.Vector3())
  const offsetY = Math.max(size.y * 2.8, 4.6)

  productRoot.position.set(0, offsetY, 0)
  productRoot.scale.setScalar(INTRO_START_SCALE)
  productRoot.rotation.set(
    INTRO_START_ROTATION.x,
    INTRO_START_ROTATION.y,
    INTRO_START_ROTATION.z,
  )

  if (state.floor && !Array.isArray(state.floor.material)) {
    const floorMaterial = state.floor.material as THREE.ShadowMaterial
    floorMaterial.opacity = 0.02
  }

  if (state.camera && state.controls) {
    const endPosition = state.camera.position.clone()
    const endTarget = state.controls.target.clone()
    const startPosition = endPosition.clone().add(
      new THREE.Vector3(size.x * 0.45, size.y * 2.25, size.z * 0.85),
    )
    const startTarget = endTarget.clone().add(new THREE.Vector3(0, size.y * 0.6, 0))

    state.camera.position.copy(startPosition)
    state.controls.target.copy(startTarget)
    state.controls.update()

    state.cameraIntroAnimation = {
      startTime: performance.now(),
      duration: INTRO_DURATION_MS,
      startPosition,
      endPosition,
      startTarget,
      endTarget,
    }

    state.controls.enabled = false
  }

  state.introAnimation = {
    startTime: performance.now(),
    duration: INTRO_DURATION_MS,
    offsetY,
    startScale: INTRO_START_SCALE,
    startRotationX: INTRO_START_ROTATION.x,
    startRotationY: INTRO_START_ROTATION.y,
    startRotationZ: INTRO_START_ROTATION.z,
  }
}

const syncAppearance = (state: SceneState, config: Config) => {
  const metalHex = MATERIAL_SWATCHES[config.material]
  const centerStoneHex = STONE_SWATCHES[config.stone]

  if (!state.materials.metal) {
    state.materials.metal = createMetalMaterial(metalHex)
    applySharedMaterial(state.metalMeshes, state.materials.metal)
  } else {
    updateMetalMaterial(state.materials.metal, metalHex)
  }

  if (!state.materials.accent) {
    state.materials.accent = createStoneMaterial('#ffffff', true)
    applySharedMaterial(state.accentStoneMeshes, state.materials.accent)
  } else {
    updateStoneMaterial(state.materials.accent, '#ffffff', true)
  }

  if (!state.materials.center) {
    state.materials.center = createStoneMaterial(centerStoneHex, false)
    applySharedMaterial(state.centerStoneMeshes, state.materials.center)
  } else {
    updateStoneMaterial(state.materials.center, centerStoneHex, false)
  }
}

const updateFocus = (state: SceneState, bounds: THREE.Box3) => {
  const productCenter = bounds.getCenter(new THREE.Vector3())
  const visibleCenterStone = state.centerStoneMeshes.find((mesh) => isHierarchyVisible(mesh)) ?? state.centerStoneMeshes[0]
  const centerStoneBounds = visibleCenterStone ? new THREE.Box3().setFromObject(visibleCenterStone) : bounds
  const centerStoneTarget = centerStoneBounds.getCenter(new THREE.Vector3())

  state.focus = {
    product: productCenter,
    centerStone: centerStoneTarget,
    radius: Math.max(MIN_FIT_DISTANCE, getFitDistanceForBounds(state.camera!, bounds) * FIT_DISTANCE_MULTIPLIER),
    centerRadius: Math.max(1.35, getFitDistanceForBounds(state.camera!, centerStoneBounds) * 1.45),
  }
}

const applyGeometryState = (state: SceneState, config: Config, recenterCamera: boolean) => {
  const { productModel, camera, controls, baseScale } = state
  if (!productModel || !camera || !controls) return null

  const activeBasketKey = BASKET_STYLE_MAP[config.style]
  const currentBasket = state.basketGroups[state.activeBasketKey]
  const nextBasket = state.basketGroups[activeBasketKey]
  startPartSwap(state, 'basket', currentBasket, nextBasket)
  state.activeBasketKey = activeBasketKey

  const activeBandKey = BAND_KEY_MAP[config.band]
  const currentBand = state.ringGroups[state.activeBandKey]
  const nextBand = state.ringGroups[activeBandKey]
  startPartSwap(state, 'ring', currentBand, nextBand)
  state.activeBandKey = activeBandKey

  const sizeScale = clampSizeScale(config.size)
  productModel.scale.setScalar(baseScale * sizeScale)
  productModel.updateMatrixWorld(true)

  const bounds = normalizeModelPlacement(productModel)
  updateFocus(state, bounds)

  if (recenterCamera) {
    setOrbitView(camera, controls, state.focus.product, state.focus.radius, HERO_AZIMUTH, HERO_ELEVATION)
  }

  return bounds
}

const collectMeshes = (root: THREE.Object3D) => {
  const centerStoneMeshes: THREE.Mesh[] = []
  const accentStoneMeshes: THREE.Mesh[] = []
  const metalMeshes: THREE.Mesh[] = []

  root.traverse((node: THREE.Object3D) => {
    if (!isMeshObject(node)) return
    const name = node.name ?? ''

    if (CENTER_STONE_NAME.test(name)) {
      centerStoneMeshes.push(node)
      return
    }

    if (ACCENT_STONE_NAME.test(name)) {
      accentStoneMeshes.push(node)
      return
    }

    if (METAL_NAME.test(name)) {
      metalMeshes.push(node)
      return
    }

    metalMeshes.push(node)
  })

  return { centerStoneMeshes, accentStoneMeshes, metalMeshes }
}

const triggerAdvancedIntro = (state: SceneState, config: Config) => {
  const bounds = applyGeometryState(state, config, true)
  if (!bounds) return
  startIntroAnimation(state, bounds)
}

export const PlayCanvasViewer = forwardRef<PlayCanvasViewerHandle, PlayCanvasViewerProps>(function PlayCanvasViewer(
  { config, onLoadingChange, onLoadingProgress, onProgress, onReady },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const latestConfigRef = useRef(config)
  const previousConfigRef = useRef(config)
  const sceneRef = useRef<SceneState>({
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    productRoot: null,
    productModel: null,
    floor: null,
    animationFrame: 0,
    resizeObserver: null,
    introAnimation: null,
    cameraIntroAnimation: null,
    basketSwap: null,
    ringSwap: null,
    activeBasketKey: BASKET_STYLE_MAP[config.style],
    activeBandKey: BAND_KEY_MAP[config.band],
    baseScale: 1,
    metalMeshes: [],
    accentStoneMeshes: [],
    centerStoneMeshes: [],
    basketGroups: createEmptyBasketGroups(),
    ringGroups: createEmptyRingGroups(),
    focus: {
      product: new THREE.Vector3(),
      centerStone: new THREE.Vector3(),
      radius: MIN_FIT_DISTANCE,
      centerRadius: 1.4,
    },
    materials: {
      metal: null,
      accent: null,
      center: null,
    },
  })

  latestConfigRef.current = config

  useImperativeHandle(ref, () => ({
    captureScreenshot: () => {
      const renderer = sceneRef.current.renderer
      if (!renderer) return null
      return renderer.domElement.toDataURL('image/png')
    },
    toggleFullscreen: async () => {
      const element = mountRef.current
      if (!element) return

      if (document.fullscreenElement) {
        await document.exitFullscreen()
        return
      }

      if (element.requestFullscreen) {
        await element.requestFullscreen()
      }
    },
    focusStone: () => {
      const { camera, controls, focus } = sceneRef.current
      if (!camera || !controls) return
      setOrbitView(camera, controls, focus.centerStone, focus.centerRadius, STONE_AZIMUTH, STONE_ELEVATION)
    },
    focusProduct: () => {
      const { camera, controls, focus } = sceneRef.current
      if (!camera || !controls) return
      setOrbitView(camera, controls, focus.product, focus.radius, HERO_AZIMUTH, HERO_ELEVATION)
    },
    replayIntro: () => {
      triggerAdvancedIntro(sceneRef.current, latestConfigRef.current)
    },
  }), [])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined

    onLoadingChange?.(true)
    onLoadingProgress?.(8)
    onProgress?.(8)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#f7f7f2')

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    })
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.02
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))

    const pmremGenerator = new THREE.PMREMGenerator(renderer)
    const environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.03)
    scene.environment = environment.texture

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

    const ambient = new THREE.HemisphereLight('#ffffff', '#ebe7df', 1.1)
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.3)
    keyLight.position.set(4.4, 7.2, 6)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1536, 1536)
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 30
    keyLight.shadow.camera.left = -6
    keyLight.shadow.camera.right = 6
    keyLight.shadow.camera.top = 6
    keyLight.shadow.camera.bottom = -6
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight('#fff6ea', 0.9)
    rimLight.position.set(-5.2, 3.4, -4.2)
    scene.add(rimLight)

    const fillLight = new THREE.DirectionalLight('#f3f7ff', 0.6)
    fillLight.position.set(0, 5.4, 8.4)
    scene.add(fillLight)

    const sparkleLight = new THREE.PointLight('#ffffff', 8, 10, 2)
    sparkleLight.position.set(0.4, 1.9, 1.25)
    scene.add(sparkleLight)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.ShadowMaterial({ color: '#000000', opacity: 0.18 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.01
    floor.receiveShadow = true
    scene.add(floor)

    const productRoot = new THREE.Group()
    scene.add(productRoot)

    const resize = () => {
      const width = mount.clientWidth || 1
      const height = mount.clientHeight || 1
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    resize()

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(mount)

    sceneRef.current = {
      ...sceneRef.current,
      renderer,
      scene,
      camera,
      controls,
      productRoot,
      floor,
      resizeObserver,
    }

    setOrbitView(camera, controls, new THREE.Vector3(0, 0.35, 0), 4, HERO_AZIMUTH, HERO_ELEVATION)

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
        model.traverse((node: THREE.Object3D) => {
          if (!isMeshObject(node)) return
          node.castShadow = true
          node.receiveShadow = true
          node.frustumCulled = false

          if (Array.isArray(node.material)) {
            node.material.forEach((material: THREE.Material) => {
              material.side = THREE.FrontSide
            })
          } else if (node.material) {
            node.material.side = THREE.FrontSide
          }
        })

        productRoot.add(model)

        const sceneNode = model.getObjectByName('Scene_1') ?? model
        const basketRoot = sceneNode.getObjectByName('Basket') ?? undefined
        const ringRoot = sceneNode.getObjectByName('Ring') ?? undefined

        const basketChildMap = buildNamedChildMap(basketRoot)
        const ringChildMap = buildNamedChildMap(ringRoot)

        const basketGroups: GroupMap<BasketGroupKey> = {
          classic: resolveGroupByAliases(basketChildMap, ['Solitair', 'Solitaire']),
          halo: resolveGroupByAliases(basketChildMap, ['Cushion_Halo', 'Halo', 'CushionHalo']),
          pear: resolveGroupByAliases(basketChildMap, ['Pear_Halo', 'Pear', 'PearHalo']),
        }

        const ringGroups: GroupMap<BandGroupKey> = {
          alliance: resolveGroupByAliases(ringChildMap, ['Alliance']),
          baguette: resolveGroupByAliases(ringChildMap, ['Baguette']),
          pave: resolveGroupByAliases(ringChildMap, ['Pave']),
          paveSide: resolveGroupByAliases(ringChildMap, ['Pave_Side', 'PaveSide']),
          solitaire: resolveGroupByAliases(ringChildMap, ['Soli', 'Solitaire']),
        }

        const rawBounds = computeVisibleBounds(model)
        const rawSize = rawBounds.getSize(new THREE.Vector3())
        const rawCenter = rawBounds.getCenter(new THREE.Vector3())
        const baseScale = 0.92 / Math.max(rawSize.x, rawSize.y, rawSize.z || 1)

        model.scale.setScalar(baseScale)
        model.position.sub(rawCenter.multiplyScalar(baseScale))

        const { centerStoneMeshes, accentStoneMeshes, metalMeshes } = collectMeshes(model)

        sceneRef.current = {
          ...sceneRef.current,
          productModel: model,
          baseScale,
          centerStoneMeshes,
          accentStoneMeshes,
          metalMeshes,
          basketGroups,
          ringGroups,
          activeBasketKey: BASKET_STYLE_MAP[latestConfigRef.current.style],
          activeBandKey: BAND_KEY_MAP[latestConfigRef.current.band],
        }

        syncAppearance(sceneRef.current, latestConfigRef.current)
        triggerAdvancedIntro(sceneRef.current, latestConfigRef.current)

        onLoadingProgress?.(100)
        onProgress?.(100)
        onLoadingChange?.(false)
        onReady?.()
      },
      (event: ProgressEvent<EventTarget>) => {
        if (!event.total) return
        const progress = Math.round((event.loaded / event.total) * 62) + 14
        onLoadingProgress?.(progress)
        onProgress?.(progress)
      },
      (error: unknown) => {
        console.error('Failed to load engagement ring model', error)
        onLoadingChange?.(false)
      },
    )

    const renderLoop = (time = performance.now()) => {
      sceneRef.current.animationFrame = requestAnimationFrame(renderLoop)
      updateIntroAnimation(sceneRef.current, time)
      updatePartSwap(sceneRef.current, 'basket', time)
      updatePartSwap(sceneRef.current, 'ring', time)
      controls.update()
      renderer.render(scene, camera)
    }

    renderLoop()

    return () => {
      const currentState = sceneRef.current

      cancelAnimationFrame(currentState.animationFrame)
      currentState.resizeObserver?.disconnect()
      controls.dispose()
      dracoLoader.dispose()
      pmremGenerator.dispose()
      environment.texture.dispose()
      currentState.materials.metal?.dispose()
      currentState.materials.accent?.dispose()
      currentState.materials.center?.dispose()

      productRoot.traverse((node: THREE.Object3D) => {
        if (isMeshObject(node)) {
          node.geometry?.dispose()
        }
      })

      renderer.dispose()
      scene.clear()
      mount.innerHTML = ''
    }
  }, [onLoadingChange, onLoadingProgress, onProgress, onReady])

  useEffect(() => {
    if (!sceneRef.current.productModel) return
    syncAppearance(sceneRef.current, config)
  }, [config.material, config.stone])

  useEffect(() => {
    const state = sceneRef.current
    if (!state.productModel) return

    const previous = previousConfigRef.current
    const sizeChanged = previous.size !== config.size
    const styleChanged = previous.style !== config.style
    const bandChanged = previous.band !== config.band

    if (sizeChanged || styleChanged || bandChanged) {
      applyGeometryState(state, config, sizeChanged)
    }

    previousConfigRef.current = config
  }, [config.band, config.size, config.style])

  return <div ref={mountRef} className="viewer-root" />
})

export default PlayCanvasViewer
