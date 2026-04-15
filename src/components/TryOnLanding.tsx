import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core'
import {
  IconCamera,
  IconCameraRotate,
  IconDownload,
  IconHandFinger,
  IconPhotoCheck,
  IconX,
} from '@tabler/icons-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MATERIALS, STONES, STYLES, normalizeConfig } from '../data/configOptions'
import type { Config } from '../types/configurator'
import { decodeTryOnConfigFromParam } from '../utils/tryOn'

/* ─── Constants ──────────────────────────────────────────────────────────── */

const RING_OVERLAY_IMAGES: Record<string, string> = {
  // We'll draw ring overlays procedurally based on config
}

const HAND_LANDMARKS = {
  RING_FINGER_MCP: 13,
  RING_FINGER_PIP: 14,
  RING_FINGER_DIP: 15,
  RING_FINGER_TIP: 16,
  MIDDLE_FINGER_MCP: 9,
  INDEX_FINGER_MCP: 5,
  WRIST: 0,
}

/* ─── Ring drawing utility ───────────────────────────────────────────────── */

const MATERIAL_COLORS: Record<string, { main: string; highlight: string; shadow: string }> = {
  'yellow-gold': { main: '#D4AF37', highlight: '#F5E6A3', shadow: '#9E7A1A' },
  'white-gold': { main: '#C0C0C0', highlight: '#E8E8E8', shadow: '#8A8A8A' },
  'rose-gold': { main: '#B76E79', highlight: '#E4B0B8', shadow: '#8B4A55' },
  platinum: { main: '#E5E4E2', highlight: '#FFFFFF', shadow: '#B0AFAD' },
}

const STONE_COLORS: Record<string, { main: string; sparkle: string }> = {
  diamond: { main: '#E8F4FF', sparkle: '#FFFFFF' },
  emerald: { main: '#4FBF8A', sparkle: '#A0FFD0' },
  ruby: { main: '#B6334D', sparkle: '#FF7090' },
  sapphire: { main: '#4266D1', sparkle: '#90B0FF' },
}

function drawRingOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  angle: number,
  config: Config,
  time: number,
) {
  const metal = MATERIAL_COLORS[config.material] ?? MATERIAL_COLORS['white-gold']
  const stone = STONE_COLORS[config.stone] ?? STONE_COLORS['diamond']

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)

  const bandWidth = width * 1.15
  const bandHeight = height * 0.38
  const stoneSize = bandWidth * 0.28

  // ─── Shadow ────────────────────────────────────────────────────────────────
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetX = 2
  ctx.shadowOffsetY = 4

  // ─── Band (ring body) ─────────────────────────────────────────────────────
  const bandGrad = ctx.createLinearGradient(-bandWidth / 2, -bandHeight / 2, bandWidth / 2, bandHeight / 2)
  bandGrad.addColorStop(0, metal.highlight)
  bandGrad.addColorStop(0.3, metal.main)
  bandGrad.addColorStop(0.6, metal.shadow)
  bandGrad.addColorStop(0.85, metal.main)
  bandGrad.addColorStop(1, metal.highlight)

  ctx.beginPath()
  ctx.ellipse(0, 0, bandWidth / 2, bandHeight / 2, 0, 0, Math.PI * 2)
  ctx.fillStyle = bandGrad
  ctx.fill()

  // Inner hole (cut-out effect)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.ellipse(0, 0, bandWidth / 2 - bandWidth * 0.12, bandHeight / 2 - bandHeight * 0.18, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'

  // Inner edge highlight
  ctx.shadowColor = 'transparent'
  ctx.beginPath()
  ctx.ellipse(0, 0, bandWidth / 2 - bandWidth * 0.1, bandHeight / 2 - bandHeight * 0.15, 0, 0, Math.PI * 2)
  ctx.strokeStyle = metal.highlight + '80'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Outer edge highlight
  ctx.beginPath()
  ctx.ellipse(0, 0, bandWidth / 2, bandHeight / 2, 0, 0, Math.PI * 2)
  ctx.strokeStyle = metal.highlight + '60'
  ctx.lineWidth = 1
  ctx.stroke()

  // ─── Center stone ─────────────────────────────────────────────────────────
  const stoneY = -bandHeight / 2 - stoneSize * 0.15

  // Stone glow
  const glowGrad = ctx.createRadialGradient(0, stoneY, 0, 0, stoneY, stoneSize * 1.5)
  glowGrad.addColorStop(0, stone.sparkle + '50')
  glowGrad.addColorStop(1, stone.sparkle + '00')
  ctx.fillStyle = glowGrad
  ctx.fillRect(-stoneSize * 1.5, stoneY - stoneSize * 1.5, stoneSize * 3, stoneSize * 3)

  // Setting / prongs
  ctx.shadowColor = 'rgba(0,0,0,0.2)'
  ctx.shadowBlur = 4

  const prongCount = config.style === 'halo' ? 0 : 4
  if (prongCount > 0) {
    ctx.strokeStyle = metal.main
    ctx.lineWidth = 2
    for (let i = 0; i < prongCount; i++) {
      const prongAngle = (Math.PI * 2 * i) / prongCount - Math.PI / 4
      const px = Math.cos(prongAngle) * stoneSize * 0.55
      const py = stoneY + Math.sin(prongAngle) * stoneSize * 0.55
      ctx.beginPath()
      ctx.moveTo(px * 0.3, stoneY + (py - stoneY) * 0.3)
      ctx.lineTo(px, py)
      ctx.stroke()
    }
  }

  // Stone shape
  ctx.shadowColor = 'transparent'
  const stoneGrad = ctx.createRadialGradient(
    -stoneSize * 0.2,
    stoneY - stoneSize * 0.2,
    0,
    0,
    stoneY,
    stoneSize * 0.5,
  )
  stoneGrad.addColorStop(0, stone.sparkle)
  stoneGrad.addColorStop(0.4, stone.main)
  stoneGrad.addColorStop(1, stone.main + 'CC')

  if (config.style === 'vintage') {
    // Pear shape
    ctx.beginPath()
    ctx.moveTo(0, stoneY - stoneSize * 0.6)
    ctx.bezierCurveTo(stoneSize * 0.45, stoneY - stoneSize * 0.4, stoneSize * 0.4, stoneY + stoneSize * 0.2, 0, stoneY + stoneSize * 0.45)
    ctx.bezierCurveTo(-stoneSize * 0.4, stoneY + stoneSize * 0.2, -stoneSize * 0.45, stoneY - stoneSize * 0.4, 0, stoneY - stoneSize * 0.6)
    ctx.fillStyle = stoneGrad
    ctx.fill()
  } else {
    // Round brilliant
    ctx.beginPath()
    ctx.arc(0, stoneY, stoneSize * 0.45, 0, Math.PI * 2)
    ctx.fillStyle = stoneGrad
    ctx.fill()
  }

  // Halo ring of accent stones
  if (config.style === 'halo') {
    const haloCount = 12
    const haloRadius = stoneSize * 0.6
    for (let i = 0; i < haloCount; i++) {
      const haloAngle = (Math.PI * 2 * i) / haloCount + time * 0.0002
      const hx = Math.cos(haloAngle) * haloRadius
      const hy = stoneY + Math.sin(haloAngle) * haloRadius
      ctx.beginPath()
      ctx.arc(hx, hy, stoneSize * 0.08, 0, Math.PI * 2)
      ctx.fillStyle = stone.sparkle + 'CC'
      ctx.fill()
    }
  }

  // Sparkle animation
  const sparkleCount = 3
  for (let i = 0; i < sparkleCount; i++) {
    const phase = time * 0.003 + (i * Math.PI * 2) / sparkleCount
    const sx = Math.cos(phase) * stoneSize * 0.25
    const sy = stoneY + Math.sin(phase) * stoneSize * 0.25
    const opacity = Math.max(0, Math.sin(phase * 2 + i)) * 0.8
    if (opacity > 0.1) {
      ctx.beginPath()
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255,255,255,${opacity})`
      ctx.fill()
    }
  }

  // ─── Pavé accents on band ─────────────────────────────────────────────────
  if (config.band === 'pave' || config.band === 'pave-side') {
    const paveCount = 8
    for (let i = 0; i < paveCount; i++) {
      const t = (i / paveCount) * Math.PI - Math.PI / 2
      if (Math.abs(t + Math.PI / 2) < 0.4) continue // skip near top (stone area)
      const px = Math.cos(t) * (bandWidth / 2 - bandWidth * 0.06)
      const py = Math.sin(t) * (bandHeight / 2 - bandHeight * 0.06)
      ctx.beginPath()
      ctx.arc(px, py, 2, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff90'
      ctx.fill()
    }
  }

  ctx.restore()
}

/* ─── Hand detection utilities using canvas heuristics ───────────────────── */

interface HandLandmark {
  x: number
  y: number
  z: number
}

interface HandDetection {
  landmarks: HandLandmark[]
  handedness: 'Left' | 'Right'
}

/* ─── TryOn Camera Component ─────────────────────────────────────────────── */

interface TryOnCameraProps {
  config: Config
}

const TryOnCamera = ({ config }: TryOnCameraProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animFrameRef = useRef<number>(0)
  const handsRef = useRef<any>(null)
  const cameraRef = useRef<any>(null)

  const [cameraReady, setCameraReady] = useState(false)
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment')
  const [handDetected, setHandDetected] = useState(false)
  const [capturedImage, setCapturedImage] = useState<string | null>(null)
  const [mediapipeLoaded, setMediapipeLoaded] = useState(false)
  const [mediapipeError, setMediapipeError] = useState(false)
  const [fallbackMode, setFallbackMode] = useState(false)

  const detectionRef = useRef<HandDetection | null>(null)
  const smoothedPosRef = useRef<{ x: number; y: number; w: number; angle: number } | null>(null)

  // Smoothing factor for landmark positions (0 = no smoothing, 1 = no movement)
  const SMOOTHING = 0.55

  /* ─── Load MediaPipe Hands via CDN ──────────────────────────────────────── */

  useEffect(() => {
    let cancelled = false

    const loadMediaPipe = async () => {
      try {
        // Check if already loaded
        if ((window as any).Hands) {
          setMediapipeLoaded(true)
          return
        }

        // Load MediaPipe scripts from CDN
        const loadScript = (src: string): Promise<void> =>
          new Promise((resolve, reject) => {
            if (document.querySelector(`script[src="${src}"]`)) {
              resolve()
              return
            }
            const script = document.createElement('script')
            script.src = src
            script.crossOrigin = 'anonymous'
            script.onload = () => resolve()
            script.onerror = () => reject(new Error(`Failed to load: ${src}`))
            document.head.appendChild(script)
          })

        await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js')
        await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils@0.3.1675466862/camera_utils.js')

        // Wait a tick for scripts to register globals
        await new Promise((r) => setTimeout(r, 200))

        if (!cancelled) {
          if ((window as any).Hands) {
            setMediapipeLoaded(true)
          } else {
            console.warn('[TryOn] MediaPipe globals not found after loading, entering fallback')
            setMediapipeError(true)
            setFallbackMode(true)
          }
        }
      } catch (e) {
        console.error('[TryOn] Failed to load MediaPipe:', e)
        if (!cancelled) {
          setMediapipeError(true)
          setFallbackMode(true)
        }
      }
    }

    loadMediaPipe()

    return () => {
      cancelled = true
    }
  }, [])

  /* ─── Initialize camera + hand tracking ──────────────────────────────────── */

  const initCamera = useCallback(async () => {
    const video = videoRef.current
    if (!video) return

    // Stop existing stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }

    // Clean up previous MediaPipe instances
    if (handsRef.current) {
      handsRef.current.close()
      handsRef.current = null
    }
    if (cameraRef.current) {
      cameraRef.current.stop()
      cameraRef.current = null
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })

      streamRef.current = stream
      video.srcObject = stream

      await new Promise<void>((resolve) => {
        video.onloadedmetadata = () => {
          video.play().then(() => resolve()).catch(() => resolve())
        }
      })

      setCameraReady(true)

      // Initialize MediaPipe Hands if loaded
      if (mediapipeLoaded && (window as any).Hands) {
        const Hands = (window as any).Hands
        const Camera = (window as any).Camera

        const hands = new Hands({
          locateFile: (file: string) =>
            `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`,
        })

        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.6,
          minTrackingConfidence: 0.5,
        })

        hands.onResults((results: any) => {
          if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0]
            const handedness =
              results.multiHandedness?.[0]?.label === 'Left' ? 'Left' : 'Right'
            detectionRef.current = {
              landmarks: landmarks.map((lm: any) => ({ x: lm.x, y: lm.y, z: lm.z || 0 })),
              handedness,
            }
            setHandDetected(true)
          } else {
            detectionRef.current = null
            setHandDetected(false)
          }
        })

        await hands.initialize()
        handsRef.current = hands

        if (Camera) {
          const camera = new Camera(video, {
            onFrame: async () => {
              if (handsRef.current) {
                await handsRef.current.send({ image: video })
              }
            },
            width: 1280,
            height: 720,
          })
          camera.start()
          cameraRef.current = camera
        }
      } else if (fallbackMode) {
        // Fallback: simple rendering loop without hand tracking
        startFallbackRenderLoop()
      }
    } catch (err) {
      console.error('[TryOn] Camera init failed:', err)
    }
  }, [facingMode, mediapipeLoaded, fallbackMode])

  useEffect(() => {
    if (mediapipeLoaded || fallbackMode) {
      initCamera()
    }

    return () => {
      cancelAnimationFrame(animFrameRef.current)
      if (handsRef.current) {
        handsRef.current.close()
        handsRef.current = null
      }
      if (cameraRef.current) {
        cameraRef.current.stop()
        cameraRef.current = null
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
    }
  }, [initCamera, mediapipeLoaded, fallbackMode])

  /* ─── Fallback render loop (no hand tracking) ─────────────────────────── */

  const startFallbackRenderLoop = useCallback(() => {
    const drawFrame = () => {
      animFrameRef.current = requestAnimationFrame(drawFrame)
      const video = videoRef.current
      const canvas = overlayCanvasRef.current
      if (!video || !canvas || video.readyState < 2) return

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480

      // Draw video
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      // Draw ring at center-bottom area (fixed position fallback)
      const ringX = canvas.width * 0.5
      const ringY = canvas.height * 0.6
      const ringSize = canvas.width * 0.12
      drawRingOverlay(ctx, ringX, ringY, ringSize, ringSize * 0.65, 0, config, performance.now())

      // Instruction text
      ctx.fillStyle = 'rgba(0,0,0,0.5)'
      ctx.fillRect(canvas.width / 2 - 160, canvas.height - 60, 320, 36)
      ctx.fillStyle = '#ffffff'
      ctx.font = '14px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('Place your hand in frame • Ring will track your finger', canvas.width / 2, canvas.height - 37)
    }
    animFrameRef.current = requestAnimationFrame(drawFrame)
  }, [config])

  /* ─── Overlay render loop (with hand tracking) ────────────────────────── */

  useEffect(() => {
    if (!mediapipeLoaded || fallbackMode) return

    const draw = () => {
      animFrameRef.current = requestAnimationFrame(draw)
      const video = videoRef.current
      const canvas = overlayCanvasRef.current
      if (!video || !canvas || video.readyState < 2) return

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480
      const w = canvas.width
      const h = canvas.height

      // Draw video frame
      ctx.drawImage(video, 0, 0, w, h)

      const detection = detectionRef.current
      if (!detection) {
        // No hand detected — show guide
        smoothedPosRef.current = null

        ctx.fillStyle = 'rgba(0,0,0,0.45)'
        ctx.fillRect(w / 2 - 140, h - 60, 280, 36)
        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 13px Inter, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('Show your hand to position the ring', w / 2, h - 37)

        // Draw a pulsing hand guide
        const pulse = Math.sin(performance.now() * 0.004) * 0.15 + 0.85
        ctx.globalAlpha = 0.2 * pulse
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2
        ctx.setLineDash([8, 6])
        ctx.beginPath()
        ctx.arc(w / 2, h * 0.5, 80, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.globalAlpha = 1

        return
      }

      const lm = detection.landmarks

      // Get ring finger landmarks
      const pip = lm[HAND_LANDMARKS.RING_FINGER_PIP]
      const mcp = lm[HAND_LANDMARKS.RING_FINGER_MCP]
      const dip = lm[HAND_LANDMARKS.RING_FINGER_DIP]

      if (!pip || !mcp) return

      // Calculate ring position (between PIP and MCP joints)
      const rawX = ((pip.x + mcp.x) / 2) * w
      const rawY = ((pip.y + mcp.y) / 2) * h

      // Calculate angle of finger
      const angle = Math.atan2((pip.y - mcp.y) * h, (pip.x - mcp.x) * w) + Math.PI / 2

      // Calculate ring width from hand scale
      const handScale = Math.sqrt(
        Math.pow((lm[HAND_LANDMARKS.INDEX_FINGER_MCP].x - lm[HAND_LANDMARKS.RING_FINGER_MCP].x) * w, 2) +
        Math.pow((lm[HAND_LANDMARKS.INDEX_FINGER_MCP].y - lm[HAND_LANDMARKS.RING_FINGER_MCP].y) * h, 2),
      )
      const ringWidth = handScale * 0.55

      // Apply smoothing
      const prev = smoothedPosRef.current
      if (prev) {
        smoothedPosRef.current = {
          x: prev.x + (rawX - prev.x) * (1 - SMOOTHING),
          y: prev.y + (rawY - prev.y) * (1 - SMOOTHING),
          w: prev.w + (ringWidth - prev.w) * (1 - SMOOTHING),
          angle: prev.angle + (angle - prev.angle) * (1 - SMOOTHING),
        }
      } else {
        smoothedPosRef.current = { x: rawX, y: rawY, w: ringWidth, angle }
      }

      const pos = smoothedPosRef.current

      // Draw skeleton (subtle)
      ctx.globalAlpha = 0.15
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.5

      // Finger connections
      const fingerPairs = [
        [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
        [0, 5], [5, 6], [6, 7], [7, 8],       // Index
        [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
        [0, 13], [13, 14], [14, 15], [15, 16], // Ring
        [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
        [5, 9], [9, 13], [13, 17],             // Palm
      ]
      for (const [a, b] of fingerPairs) {
        if (lm[a] && lm[b]) {
          ctx.beginPath()
          ctx.moveTo(lm[a].x * w, lm[a].y * h)
          ctx.lineTo(lm[b].x * w, lm[b].y * h)
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1

      // Draw ring overlay
      drawRingOverlay(
        ctx,
        pos.x,
        pos.y,
        pos.w,
        pos.w * 0.6,
        pos.angle,
        config,
        performance.now(),
      )

      // Draw tracking indicator dots on ring finger
      ctx.globalAlpha = 0.4
      for (const idx of [HAND_LANDMARKS.RING_FINGER_MCP, HAND_LANDMARKS.RING_FINGER_PIP, HAND_LANDMARKS.RING_FINGER_DIP, HAND_LANDMARKS.RING_FINGER_TIP]) {
        const pt = lm[idx]
        if (!pt) continue
        ctx.beginPath()
        ctx.arc(pt.x * w, pt.y * h, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#D4AF37'
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    animFrameRef.current = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(animFrameRef.current)
    }
  }, [config, mediapipeLoaded, fallbackMode])

  /* ─── Flip camera ──────────────────────────────────────────────────────── */

  const flipCamera = useCallback(() => {
    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))
  }, [])

  /* ─── Capture photo ────────────────────────────────────────────────────── */

  const capturePhoto = useCallback(() => {
    const canvas = overlayCanvasRef.current
    if (!canvas) return
    const dataUrl = canvas.toDataURL('image/png')
    setCapturedImage(dataUrl)
  }, [])

  const downloadCapture = useCallback(() => {
    if (!capturedImage) return
    const a = document.createElement('a')
    a.href = capturedImage
    a.download = `ring-tryon-${Date.now()}.png`
    a.click()
  }, [capturedImage])

  const dismissCapture = useCallback(() => {
    setCapturedImage(null)
  }, [])

  return (
    <Box style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', borderRadius: 16 }}>
      {/* Hidden video element (MediaPipe reads from this directly) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: 'none',
        }}
      />

      {/* Rendered overlay canvas (what the user sees) */}
      <canvas
        ref={overlayCanvasRef}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          borderRadius: 16,
        }}
      />

      {/* Loading overlay */}
      {!cameraReady && (
        <Box
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            background: 'rgba(0,0,0,0.7)',
            borderRadius: 16,
            zIndex: 10,
          }}
        >
          <Stack align="center" gap="md">
            <Loader color="gold" size="lg" type="dots" />
            <Text c="white" size="sm" fw={500}>
              {mediapipeLoaded ? 'Initializing camera…' : 'Loading hand tracking…'}
            </Text>
          </Stack>
        </Box>
      )}

      {/* Hand detection status badge */}
      {cameraReady && (
        <Badge
          variant="filled"
          color={handDetected ? 'green' : 'orange'}
          size="lg"
          radius="xl"
          leftSection={<IconHandFinger size={14} />}
          style={{
            position: 'absolute',
            top: 16,
            left: 16,
            zIndex: 5,
            backdropFilter: 'blur(8px)',
            background: handDetected
              ? 'rgba(34,139,34,0.75)'
              : fallbackMode
                ? 'rgba(120,120,120,0.75)'
                : 'rgba(220,120,20,0.75)',
            transition: 'background 0.3s ease',
          }}
        >
          {handDetected ? 'Hand Tracked' : fallbackMode ? 'Preview Mode' : 'Searching…'}
        </Badge>
      )}

      {/* Camera controls */}
      {cameraReady && (
        <Group
          gap="sm"
          style={{
            position: 'absolute',
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 5,
          }}
        >
          <Tooltip label="Flip camera">
            <ActionIcon
              onClick={flipCamera}
              size="xl"
              radius="xl"
              variant="filled"
              color="dark"
              style={{
                background: 'rgba(0,0,0,0.55)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              <IconCameraRotate size={22} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Take photo">
            <ActionIcon
              onClick={capturePhoto}
              size={56}
              radius="xl"
              variant="filled"
              style={{
                background: 'rgba(255,255,255,0.2)',
                backdropFilter: 'blur(12px)',
                border: '3px solid rgba(255,255,255,0.7)',
                transition: 'transform 0.15s ease',
              }}
              onMouseDown={(e) => {
                ;(e.currentTarget as HTMLElement).style.transform = 'scale(0.9)'
              }}
              onMouseUp={(e) => {
                ;(e.currentTarget as HTMLElement).style.transform = 'scale(1)'
              }}
            >
              <IconCamera size={28} color="white" />
            </ActionIcon>
          </Tooltip>
          <Box style={{ width: 48 }} /> {/* Spacer for balance */}
        </Group>
      )}

      {/* Captured image overlay */}
      {capturedImage && (
        <Box
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 20,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 16,
            padding: 20,
          }}
        >
          <img
            src={capturedImage}
            alt="Captured try-on"
            style={{
              maxWidth: '100%',
              maxHeight: '70%',
              borderRadius: 12,
              border: '2px solid rgba(255,255,255,0.15)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            }}
          />
          <Group mt="lg" gap="md">
            <Button
              leftSection={<IconDownload size={18} />}
              onClick={downloadCapture}
              radius="xl"
              color="gold"
              size="md"
            >
              Save Photo
            </Button>
            <Button
              leftSection={<IconX size={18} />}
              onClick={dismissCapture}
              radius="xl"
              variant="subtle"
              color="gray"
              size="md"
              style={{ color: '#fff' }}
            >
              Dismiss
            </Button>
          </Group>
        </Box>
      )}
    </Box>
  )
}

/* ─── TryOnLanding Page ──────────────────────────────────────────────────── */

export const TryOnLanding = () => {
  const config = useMemo(() => {
    const query = new URLSearchParams(window.location.search)
    const encoded = query.get('config')
    const partial = encoded ? decodeTryOnConfigFromParam(encoded) : null
    return normalizeConfig(partial)
  }, [])

  const [showCamera, setShowCamera] = useState(false)

  const materialLabel = MATERIALS.find((m) => m.id === config.material)?.label ?? 'Metal'
  const stoneLabel = STONES.find((s) => s.id === config.stone)?.label ?? 'Stone'
  const styleLabel = STYLES.find((s) => s.id === config.style)?.label ?? 'Style'

  const metal = MATERIAL_COLORS[config.material] ?? MATERIAL_COLORS['white-gold']

  return (
    <Box
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        background: 'radial-gradient(ellipse at 30% 20%, rgba(212,175,55,0.08), transparent 50%), #efdedc',
      }}
    >
      {!showCamera ? (
        /* ─── Pre-camera landing ─────────────────────────────────────────── */
        <Paper
          radius="xl"
          p="xl"
          style={{
            maxWidth: 520,
            width: '100%',
            background: 'rgba(255,255,255,0.72)',
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            border: '1px solid rgba(255,255,255,0.5)',
            boxShadow: '0 12px 48px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.6)',
          }}
        >
          <Stack gap="lg">
            {/* Decorative ring icon */}
            <Box
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: `linear-gradient(135deg, ${metal.highlight}, ${metal.main}, ${metal.shadow})`,
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto',
                boxShadow: `0 4px 20px ${metal.main}44`,
              }}
            >
              <IconHandFinger size={32} color="#fff" stroke={1.5} />
            </Box>

            <Title order={2} ta="center" style={{ letterSpacing: -0.3 }}>
              Virtual Try‑On
            </Title>

            <Text c="dimmed" ta="center" size="sm" style={{ lineHeight: 1.6 }}>
              Use your camera to see how this ring looks on your hand in real time.
              Our AI hand tracking positions the ring precisely on your ring finger.
            </Text>

            {/* Config summary card */}
            <Paper
              radius="lg"
              p="md"
              style={{
                background: 'rgba(255,255,255,0.55)',
                border: '1px solid rgba(0,0,0,0.04)',
              }}
            >
              <Stack gap={8}>
                <Text fw={600} size="sm">
                  Your design
                </Text>
                <Group gap="xs" wrap="wrap">
                  <Badge variant="light" color="gold" size="md" radius="md">
                    {materialLabel}
                  </Badge>
                  <Badge variant="light" color="stone" size="md" radius="md">
                    {stoneLabel}
                  </Badge>
                  <Badge variant="light" color="mocha" size="md" radius="md">
                    {styleLabel}
                  </Badge>
                  <Badge variant="light" color="rose" size="md" radius="md">
                    Size {config.size}
                  </Badge>
                </Group>
              </Stack>
            </Paper>

            {/* Permission info */}
            <Paper
              radius="lg"
              p="sm"
              style={{
                background: 'rgba(212,175,55,0.06)',
                border: '1px solid rgba(212,175,55,0.12)',
              }}
            >
              <Group gap="xs" wrap="nowrap">
                <IconCamera size={18} color="#D4AF37" style={{ flexShrink: 0 }} />
                <Text size="xs" c="dimmed" style={{ lineHeight: 1.4 }}>
                  Camera access is required. All processing happens on your device —
                  no images are uploaded or stored.
                </Text>
              </Group>
            </Paper>

            <Button
              onClick={() => setShowCamera(true)}
              size="lg"
              radius="xl"
              color="dark"
              fullWidth
              leftSection={<IconPhotoCheck size={20} />}
              style={{
                fontWeight: 600,
                fontSize: 16,
                height: 52,
                background: 'linear-gradient(135deg, #1a1816 0%, #2d2a26 100%)',
                boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
              }}
            >
              Start Try‑On
            </Button>

            <Button
              component="a"
              href="/"
              variant="subtle"
              color="gray"
              radius="xl"
              size="sm"
            >
              ← Back to Configurator
            </Button>
          </Stack>
        </Paper>
      ) : (
        /* ─── Camera view ────────────────────────────────────────────────── */
        <Box
          style={{
            width: '100%',
            maxWidth: 800,
            aspectRatio: '16/10',
            maxHeight: 'calc(100vh - 140px)',
            position: 'relative',
          }}
        >
          {/* Camera feed */}
          <Paper
            radius="xl"
            style={{
              width: '100%',
              height: '100%',
              overflow: 'hidden',
              boxShadow: '0 16px 64px rgba(0,0,0,0.18)',
              border: '1px solid rgba(255,255,255,0.3)',
            }}
          >
            <TryOnCamera config={config} />
          </Paper>

          {/* Config badge overlay */}
          <Paper
            radius="xl"
            p="sm"
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              zIndex: 5,
              background: 'rgba(0,0,0,0.55)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255,255,255,0.12)',
              maxWidth: 200,
            }}
          >
            <Text size="xs" c="white" fw={500}>
              {materialLabel} · {stoneLabel}
            </Text>
            <Text size="xs" c="dimmed">
              {styleLabel} · Size {config.size}
            </Text>
          </Paper>

          {/* Exit button */}
          <Button
            onClick={() => setShowCamera(false)}
            variant="subtle"
            color="gray"
            radius="xl"
            size="sm"
            style={{
              position: 'absolute',
              bottom: -48,
              left: '50%',
              transform: 'translateX(-50%)',
              color: '#1a1816',
            }}
          >
            ← Back
          </Button>
        </Box>
      )}
    </Box>
  )
}
