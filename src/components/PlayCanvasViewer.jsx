import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const MODEL_URL = '/Engagement%20Ring%20Configurator.glb'
const HERO_AZIMUTH = 0
const HERO_ELEVATION = 10

const CENTER_STONE_NAME = /(diamond_soli|diamond_pear|diamond_cushion|center|main|solitaire)/i
const ACCENT_STONE_NAME = /(brillant|geosphere|pavedia|dia(?!mond_soli|mond_pear|mond_cushion)|accent|side)/i
const METAL_NAME = /(ring|basket|chaton|metal|body|band|shank|halo|solitair|pear_halo|cushion_halo)/i
const BASKET_STYLE_MAP = {
  solitaire: 'classic',
  classic: 'classic',
  halo: 'halo',
  cushion: 'halo',
  pear: 'pear',
}

const MATERIAL_SWATCHES = {
  'white-gold': '#d9dde3',
  platinum: '#e4e8ef',
  'yellow-gold': '#d8b471',
  'rose-gold': '#cb9c92',
}

const STONE_SWATCHES = {
  diamond: '#f8fcff',
  emerald: '#4b8d7a',
  ruby: '#9e4352',
  sapphire: '#476ea4',
}

const clampSizeScale = (size) => {
  const numeric = Number.parseFloat(size)
  if (Number.isNaN(numeric)) return 1
  return THREE.MathUtils.clamp(0.92 + (numeric - 6) * 0.03, 0.84, 1.14)
}

const createMetalMaterial = (hex) =>
  new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    metalness: 0.82,
    roughness: 0.24,
    envMapIntensity: 1.85,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  })

const createStoneMaterial = (hex, accent = false) =>
  new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    metalness: 0,
    roughness: accent ? 0.03 : 0.01,
    transmission: accent ? 0.88 : 0.95,
    transparent: true,
    opacity: 1,
    ior: 2.4,
    thickness: accent ? 0.7 : 1.2,
    envMapIntensity: accent ? 1.8 : 2.2,
    clearcoat: 1,
    clearcoatRoughness: 0,
    attenuationDistance: accent ? 0.45 : 0.75,
    attenuationColor: new THREE.Color(hex),
  })

const applySharedMaterial = (meshes, material) => {
  meshes.forEach((mesh) => {
    mesh.material = material
  })
}

const isHierarchyVisible = (object) => {
  let current = object

  while (current) {
    if (current.visible === false) return false
    current = current.parent
  }

  return true
}

const computeVisibleBounds = (root) => {
  const bounds = new THREE.Box3()
  const meshBounds = new THREE.Box3()

  root.updateWorldMatrix(true, true)
  root.traverseVisible((node) => {
    if (!node.isMesh || !node.geometry) return
    if (!node.geometry.boundingBox) {
      node.geometry.computeBoundingBox()
    }
    meshBounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld)
    bounds.union(meshBounds)
  })

  return bounds.isEmpty() ? new THREE.Box3().setFromObject(root) : bounds
}

const setOrbitView = (camera, controls, target, distance, azimuthDeg = 26, elevationDeg = 14) => {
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

const getFitDistanceForBounds = (camera, bounds) => {
  const sphere = bounds.getBoundingSphere(new THREE.Sphere())
  const fov = THREE.MathUtils.degToRad(camera.fov)
  return (sphere.radius / Math.sin(fov / 2)) * 1.08
}

const normalizeModelPlacement = (model) => {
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

export const PlayCanvasViewer = forwardRef(function PlayCanvasViewer(
  { config, onLoadingChange, onLoadingProgress, onProgress, onReady },
  ref,
) {
  const mountRef = useRef(null)
  const initialStyleRef = useRef(config.style)
  const [dimmed, setDimmed] = useState(false)
  const sceneRef = useRef({
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    productRoot: null,
    productModel: null,
    floor: null,
    animationFrame: 0,
    baseScale: 1,
    metalMeshes: [],
    accentStoneMeshes: [],
    centerStoneMeshes: [],
    basketGroups: {},
    ringGroups: {},
    focus: {
      product: new THREE.Vector3(),
      centerStone: new THREE.Vector3(),
      radius: 2.6,
      centerRadius: 1.2,
    },
    materials: {
      metal: null,
      accent: null,
      center: null,
    },
  })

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
      setOrbitView(camera, controls, focus.centerStone, focus.centerRadius, 18, 16)
    },
    focusProduct: () => {
      const { camera, controls, focus } = sceneRef.current
      if (!camera || !controls) return
      setOrbitView(camera, controls, focus.product, focus.radius, HERO_AZIMUTH, HERO_ELEVATION)
    },
  }))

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
    renderer.toneMappingExposure = 1.12
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))

    const pmremGenerator = new THREE.PMREMGenerator(renderer)
    const environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = environment.texture

    mount.innerHTML = ''
    mount.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.enablePan = false
    controls.minDistance = 1.2
    controls.maxDistance = 8
    controls.minPolarAngle = THREE.MathUtils.degToRad(58)
    controls.maxPolarAngle = THREE.MathUtils.degToRad(100)

    const ambient = new THREE.HemisphereLight('#ffffff', '#ebe7df', 1.55)
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.8)
    keyLight.position.set(4.8, 7.5, 6.2)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 30
    keyLight.shadow.camera.left = -6
    keyLight.shadow.camera.right = 6
    keyLight.shadow.camera.top = 6
    keyLight.shadow.camera.bottom = -6
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight('#fff5e8', 1.15)
    rimLight.position.set(-5.2, 3.2, -4.4)
    scene.add(rimLight)

    const fillLight = new THREE.DirectionalLight('#f2f7ff', 0.95)
    fillLight.position.set(0, 5.4, 8)
    scene.add(fillLight)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.ShadowMaterial({ color: '#000000', opacity: 0.2 }),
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
    window.addEventListener('resize', resize)

    sceneRef.current = {
      ...sceneRef.current,
      renderer,
      scene,
      camera,
      controls,
      productRoot,
      floor,
    }

    setOrbitView(camera, controls, new THREE.Vector3(0, 0.25, 0), 3.2, HERO_AZIMUTH, HERO_ELEVATION)

    const dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/')

    const loader = new GLTFLoader()
    loader.setDRACOLoader(dracoLoader)

    loader.load(
      MODEL_URL,
      (gltf) => {
        onLoadingProgress?.(76)
        onProgress?.(76)

        const model = gltf.scene
        model.rotation.set(0, 0, 0)
        model.traverse((node) => {
          if (!node.isMesh) return
          node.castShadow = true
          node.receiveShadow = true
          node.frustumCulled = false
          if (node.material) {
            node.material.side = THREE.FrontSide
          }
        })

        productRoot.add(model)

        const basketGroups = {
          classic: model.getObjectByName('Solitair') || null,
          halo: model.getObjectByName('Cushion_Halo') || null,
          pear: model.getObjectByName('Pear_Halo') || null,
        }
        const ringGroups = {
          alliance: model.getObjectByName('Alliance') || null,
          baguette: model.getObjectByName('Baguette') || null,
          pave: model.getObjectByName('Pave') || null,
          paveSide: model.getObjectByName('Pave_Side') || null,
          solitaire: model.getObjectByName('Soli') || null,
        }
        const initialBasket = BASKET_STYLE_MAP[initialStyleRef.current] || 'classic'
        Object.entries(basketGroups).forEach(([key, group]) => {
          if (group) group.visible = key === initialBasket
        })
        const hasSolitaireBand = Boolean(ringGroups.solitaire)
        Object.entries(ringGroups).forEach(([key, group]) => {
          if (!group) return
          group.visible = hasSolitaireBand ? key === 'solitaire' : true
        })

        const bounds = computeVisibleBounds(model)
        const size = bounds.getSize(new THREE.Vector3())
        const center = bounds.getCenter(new THREE.Vector3())
        const baseScale = 0.92 / Math.max(size.x, size.y, size.z || 1)

        model.scale.setScalar(baseScale)
        model.position.sub(center.multiplyScalar(baseScale))

        const finalBounds = normalizeModelPlacement(model)
        const finalCenter = finalBounds.getCenter(new THREE.Vector3())
        const finalSize = finalBounds.getSize(new THREE.Vector3())
        const fitDistance = Math.max(4.2, getFitDistanceForBounds(camera, finalBounds) * 2.1)

        const centerStoneMeshes = []
        const accentStoneMeshes = []
        const metalMeshes = []

        model.traverse((node) => {
          if (!node.isMesh) return
          const name = node.name || ''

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

        const visibleCenterStone = centerStoneMeshes.find((mesh) => isHierarchyVisible(mesh)) || centerStoneMeshes[0]
        const centerStoneBox = visibleCenterStone
          ? new THREE.Box3().setFromObject(visibleCenterStone)
          : finalBounds
        const centerStoneTarget = centerStoneBox.getCenter(new THREE.Vector3())

        sceneRef.current = {
          ...sceneRef.current,
          productModel: model,
          baseScale,
          metalMeshes,
          accentStoneMeshes,
          centerStoneMeshes,
          basketGroups,
          ringGroups,
          focus: {
            product: new THREE.Vector3(
              finalCenter.x,
              finalCenter.y,
              finalCenter.z,
            ),
            centerStone: centerStoneTarget,
            radius: fitDistance,
            centerRadius: Math.max(1.4, fitDistance * 0.42),
          },
        }

        setOrbitView(
          camera,
          controls,
          sceneRef.current.focus.product,
          fitDistance,
          HERO_AZIMUTH,
          HERO_ELEVATION,
        )

        onLoadingProgress?.(100)
        onProgress?.(100)
        onLoadingChange?.(false)
        onReady?.()
      },
      (event) => {
        if (!event.total) return
        const progress = Math.round((event.loaded / event.total) * 62) + 14
        onLoadingProgress?.(progress)
        onProgress?.(progress)
      },
      (error) => {
        console.error('Failed to load engagement ring model', error)
        onLoadingChange?.(false)
      },
    )

    const renderLoop = () => {
      sceneRef.current.animationFrame = requestAnimationFrame(renderLoop)
      controls.update()
      renderer.render(scene, camera)
    }

    renderLoop()

    return () => {
      cancelAnimationFrame(sceneRef.current.animationFrame)
      window.removeEventListener('resize', resize)
      controls.dispose()
      dracoLoader.dispose()
      pmremGenerator.dispose()
      environment.texture.dispose()
      renderer.dispose()

      productRoot.traverse((node) => {
        if (node.isMesh) {
          node.geometry?.dispose?.()
          if (Array.isArray(node.material)) {
            node.material.forEach((material) => material?.dispose?.())
          } else {
            node.material?.dispose?.()
          }
        }
      })

      scene.clear()
      mount.innerHTML = ''
    }
  }, [onLoadingChange, onLoadingProgress, onProgress, onReady])

  useEffect(() => {
    const snap = sceneRef.current
    if (!snap.productModel) return

    setDimmed(true)

    const timer = setTimeout(() => {
      const {
        camera,
        productModel,
        basketGroups,
        ringGroups,
        materials,
        metalMeshes,
        accentStoneMeshes,
        centerStoneMeshes,
        baseScale,
      } = sceneRef.current

      if (!productModel) { setDimmed(false); return }

      const metalHex = MATERIAL_SWATCHES[config.material] || MATERIAL_SWATCHES['yellow-gold']
      const centerStoneHex = STONE_SWATCHES[config.stone] || STONE_SWATCHES.diamond

      materials.metal?.dispose?.()
      materials.accent?.dispose?.()
      materials.center?.dispose?.()

      materials.metal = createMetalMaterial(metalHex)
      materials.accent = createStoneMaterial('#ffffff', true)
      materials.center = createStoneMaterial(centerStoneHex, false)

      applySharedMaterial(metalMeshes, materials.metal)
      applySharedMaterial(accentStoneMeshes, materials.accent)
      applySharedMaterial(centerStoneMeshes, materials.center)

      const activeBasket = BASKET_STYLE_MAP[config.style] || 'classic'
      Object.entries(basketGroups).forEach(([key, group]) => {
        if (group) group.visible = key === activeBasket
      })

      const BAND_KEY_MAP = { 'pave-side': 'paveSide' }
      const activeBandKey = BAND_KEY_MAP[config.band] || config.band || 'solitaire'
      if (Object.keys(ringGroups).length > 0) {
        Object.entries(ringGroups).forEach(([key, group]) => {
          if (group) group.visible = key === activeBandKey
        })
      }

      const sizeScale = clampSizeScale(config.size)
      productModel.scale.setScalar(baseScale * sizeScale)
      productModel.updateMatrixWorld(true)

      const normalizedBounds = normalizeModelPlacement(productModel)
      const normalizedCenter = normalizedBounds.getCenter(new THREE.Vector3())
      const normalizedDistance = Math.max(4.2, getFitDistanceForBounds(camera, normalizedBounds) * 2.1)

      sceneRef.current.focus = {
        ...sceneRef.current.focus,
        product: new THREE.Vector3(
          normalizedCenter.x,
          normalizedCenter.y,
          normalizedCenter.z,
        ),
        radius: normalizedDistance,
      }

      setDimmed(false)
    }, 120)

    return () => clearTimeout(timer)
  }, [config.material, config.size, config.stone, config.style, config.band])

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        height: '100%',
        opacity: dimmed ? 0.15 : 1,
        transition: dimmed
          ? 'opacity 0.12s ease-in'
          : 'opacity 0.28s ease-out',
      }}
    />
  )
})

export default PlayCanvasViewer
