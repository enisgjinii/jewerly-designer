import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { ActionIcon, Box, Stack, Tooltip, Paper, Modal, Select, Button } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconCamera, IconFocus2, IconMaximize, IconRefresh, IconShare3, IconSun, IconMoon, IconVideo, IconPlayerRecordFilled, IconDiamond, IconHandClick, IconPalette } from '@tabler/icons-react'
import { notifications } from '@mantine/notifications'
import { BottomStepStrip } from './components/BottomStepStrip'
import { TryOnLanding } from './components/TryOnLanding'
import { TryOnQrModal } from './components/TryOnQrModal'
import { MATERIALS, STONES } from './data/configOptions'
import { useConfiguratorStore } from './store/configuratorStore'
import type {
  BandId,
  BottomOptionId,
  BottomStripSection,
  ConfigurableSectionId,
  MaterialId,
  StoneId,
  StyleId,
} from './types/configurator'
import type { PlayCanvasViewerHandle } from './components/PlayCanvasViewer'

const PlayCanvasViewer = lazy(() =>
  import('./components/PlayCanvasViewer').then((m) => ({ default: m.PlayCanvasViewer })),
)

const METAL_SWATCH_IMAGES: Record<MaterialId, string> = {
  'white-gold': '/Metal/Metal%20White%20Gold%20Polished.png',
  'yellow-gold': '/Metal/Metal%20Gold%20Polished.png',
  'rose-gold': '/Metal/Metal%20Rose%20Gold%20Polished.png',
  platinum: '/Metal/Metal%20White%20Gold%20Polished.png',
}

const ACTION_BAR_STYLE = {
  background: 'rgba(255,255,255,0.12)',
  backdropFilter: 'blur(24px) saturate(180%)',
  WebkitBackdropFilter: 'blur(24px) saturate(180%)',
  border: '1px solid rgba(255,255,255,0.35)',
  boxShadow: '0 4px 24px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.5)',
} as const

const BOTTOM_STRIP_CONTAINER_STYLE = {
  zIndex: 10,
} as const

type BackgroundId = 'atelier' | 'porcelain' | 'midnight' | 'studio'

const BACKGROUNDS: Array<{ value: BackgroundId; label: string; css: string }> = [
  { value: 'atelier', label: 'Atelier', css: '#efdedc' },
  { value: 'porcelain', label: 'Porcelain', css: 'linear-gradient(180deg, #f7f7fb 0%, #e9e7f0 100%)' },
  { value: 'midnight', label: 'Midnight', css: 'radial-gradient(circle at 25% 12%, rgba(255,255,255,0.10), transparent 40%), linear-gradient(180deg, #15161b 0%, #0c0d10 100%)' },
  { value: 'studio', label: 'Studio', css: 'radial-gradient(circle at 20% 12%, rgba(255,255,255,0.55), transparent 42%), linear-gradient(180deg, #ebe3dc 0%, #ddd4ce 100%)' },
]

function App() {
  const { config, updateConfig, resetConfig, shareConfig } = useConfiguratorStore()
  const viewerRef = useRef<PlayCanvasViewerHandle | null>(null)
  const [activeSection, setActiveSection] = useState<ConfigurableSectionId>('metal')
  const [showShadows, setShowShadows] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [videoModalOpen, setVideoModalOpen] = useState(false)
  const [videoFormat, setVideoFormat] = useState('webm')
  const [videoQuality, setVideoQuality] = useState('5000000')
  const [tryOnModalOpen, setTryOnModalOpen] = useState(false)
  const [backgroundId, setBackgroundId] = useState<BackgroundId>('atelier')
  const [backgroundModalOpen, setBackgroundModalOpen] = useState(false)

  const isTabletOrSmaller = useMediaQuery('(max-width: 768px)')
  const isPhone = useMediaQuery('(max-width: 480px)')
  const isShortViewport = useMediaQuery('(max-height: 560px)')

  const showToast = useCallback((message: string, color = 'dark') => {
    notifications.show({ message, color, radius: 'xl', autoClose: 2200 })
  }, [])

  const handleStartRecording = useCallback(() => {
    setVideoModalOpen(false)
    if (isRecording) return
    setIsRecording(true)
    viewerRef.current?.startRecording(
      { format: videoFormat as 'webm' | 'mp4', quality: parseInt(videoQuality) },
      () => {
        setIsRecording(false)
        notifications.show({
          title: 'Video saved!',
          message: 'Your 360 presentation video has been downloaded successfully.',
          color: 'green',
          icon: <IconVideo size={16} />
        })
      }
    )
  }, [isRecording, videoFormat, videoQuality])

  const featuredMaterials = useMemo(
    () => MATERIALS.filter((item) => ['white-gold', 'yellow-gold', 'rose-gold'].includes(item.id)),
    [],
  )

  const featuredStones = useMemo(
    () => STONES.filter((item) => ['diamond', 'emerald', 'ruby'].includes(item.id)),
    [],
  )

  const sections = useMemo<BottomStripSection[]>(
    () => [
      {
        id: 'metal',
        label: 'Metal',
        key: 'material',
        options: featuredMaterials.map((item) => ({
          ...item,
          uiType: 'swatch',
          swatchImage: METAL_SWATCH_IMAGES[item.id],
        })),
      },
      {
        id: 'gem',
        label: 'Gem',
        key: 'stone',
        options: featuredStones.map((item) => ({
          ...item,
          uiType: 'swatch',
          swatchBackground:
            item.id === 'diamond'
              ? 'radial-gradient(circle at 30% 26%, #ffffff, #dfe7f0 68%, #f8fbff 100%)'
              : item.id === 'emerald'
                ? 'radial-gradient(circle at 30% 26%, #73e0af, #16925e 68%, #a5f0ca 100%)'
                : 'radial-gradient(circle at 30% 26%, #f27b91, #b61e40 68%, #f4b2c0 100%)',
        })),
      },
      {
        id: 'basket',
        label: 'Basket',
        key: 'style',
        options: [
          { id: 'classic', label: 'Solitaire', uiType: 'swatch', swatchImage: '/Basket/Solitiar.png' },
          { id: 'halo', label: 'Halo', uiType: 'swatch', swatchImage: '/Basket/Cushion.png' },
          { id: 'vintage', label: 'Pear', uiType: 'swatch', swatchImage: '/Basket/Pear.png' },
        ],
      },
      {
        id: 'ring',
        label: 'Ring',
        key: 'band',
        options: [
          { id: 'solitaire', label: 'Solitaire', uiType: 'swatch', swatchImage: '/Ring/Soli.png' },
          { id: 'alliance', label: 'Alliance', uiType: 'swatch', swatchImage: '/Ring/Alliance.png' },
          { id: 'baguette', label: 'Baguette', uiType: 'swatch', swatchImage: '/Ring/Baguette.png' },
          { id: 'pave', label: 'Pavé', uiType: 'swatch', swatchImage: '/Ring/Pave.png' },
          { id: 'pave-side', label: 'Pavé Side', uiType: 'swatch', swatchImage: '/Ring/Pave%202.png' },
        ],
      },
    ],
    [featuredMaterials, featuredStones],
  )

  const onReset = useCallback(() => {
    resetConfig()
    setActiveSection('metal')
    viewerRef.current?.replayIntro()
    showToast('Configuration reset to atelier defaults.', 'gold')
  }, [resetConfig, showToast])

  const onShare = useCallback(async () => {
    try {
      const url = await shareConfig()
      showToast(`Share ready: ${url.slice(0, 42)}...`, 'stone')
    } catch {
      showToast('Unable to share right now. Please try again.', 'rose')
    }
  }, [shareConfig, showToast])

  const onScreenshot = useCallback(() => {
    const image = viewerRef.current?.captureScreenshot()
    if (!image) { showToast('Screenshot unavailable.', 'rose'); return }
    const link = document.createElement('a')
    link.href = image
    link.download = 'engagement-ring-configurator.png'
    link.click()
    showToast('Screenshot exported successfully.', 'gold')
  }, [showToast])

  const onFullscreen = useCallback(async () => { await viewerRef.current?.toggleFullscreen() }, [])

  const onSectionChange = useCallback((value: string) => {
    setActiveSection(value as ConfigurableSectionId)
  }, [])

  const onFocusProduct = useCallback(() => viewerRef.current?.focusProduct(), [])
  const onFocusStone = useCallback(() => viewerRef.current?.focusStone(), [])
  const onOpenRecordingModal = useCallback(() => {
    if (!isRecording) setVideoModalOpen(true)
  }, [isRecording])
  const onToggleShadows = useCallback(() => setShowShadows(s => !s), [])

  const activeSectionConfig = useMemo(
    () => sections.find((s) => s.id === activeSection) ?? sections[0],
    [activeSection, sections],
  )
  const activeSelection = useMemo(() => config[activeSectionConfig.key], [activeSectionConfig.key, config])

  const handleOptionSelect = useCallback((id: BottomOptionId) => {
    if (typeof id !== 'string') return
    switch (activeSectionConfig.key) {
      case 'material': updateConfig('material', id as MaterialId); break
      case 'stone': updateConfig('stone', id as StoneId); break
      case 'style': updateConfig('style', id as StyleId); break
      case 'band': updateConfig('band', id as BandId); break
    }
  }, [activeSectionConfig.key, updateConfig])

  const stripSections = useMemo(
    () => sections.map(({ id, label }) => ({ value: id, label })),
    [sections],
  )

  const isTryOnRoute = typeof window !== 'undefined' && window.location.pathname === '/tryon'
  if (isTryOnRoute) {
    return <TryOnLanding />
  }

  const activeBackground = BACKGROUNDS.find((b) => b.value === backgroundId) ?? BACKGROUNDS[0]

  const actionIconSize = isPhone ? 'md' : 'lg'
  const actionGap = isPhone ? 6 : 10

  const actionBarStyle = useMemo(() => {
    if (isTabletOrSmaller) {
      return {
        ...ACTION_BAR_STYLE,
        position: 'fixed',
        left: '50%',
        top: isShortViewport ? 'calc(8px + env(safe-area-inset-top))' : 'calc(12px + env(safe-area-inset-top))',
        transform: 'translateX(-50%)',
        zIndex: 20,
      } as const
    }

    return {
      ...ACTION_BAR_STYLE,
      position: 'absolute',
      right: 28,
      top: '50%',
      transform: 'translateY(-50%)',
    } as const
  }, [isShortViewport, isTabletOrSmaller])

  const bottomStripContainerStyle = useMemo(() => {
    const safeBottom = 'env(safe-area-inset-bottom)'

    if (isTabletOrSmaller) {
      return {
        ...BOTTOM_STRIP_CONTAINER_STYLE,
        position: 'fixed',
        left: '50%',
        bottom: isShortViewport ? `calc(8px + ${safeBottom})` : `calc(12px + ${safeBottom})`,
        transform: 'translateX(-50%)',
        width: 'min(980px, calc(100vw - 20px))',
      } as const
    }

    return {
      ...BOTTOM_STRIP_CONTAINER_STYLE,
      position: 'absolute',
      bottom: 24,
      left: '50%',
      transform: 'translateX(-50%)',
    } as const
  }, [isShortViewport, isTabletOrSmaller])

  return (
    <Box style={{ minHeight: '100vh', background: activeBackground.css }}>
      <Box style={{ position: 'relative', height: '100vh', minHeight: 540, background: activeBackground.css }}>
        <Suspense fallback={null}>
          <PlayCanvasViewer ref={viewerRef} config={config} showShadows={showShadows} />
        </Suspense>

        <Paper
          className="action-bar"
          radius="xl"
          p="xs"
          style={actionBarStyle}
        >
          <Stack gap={actionGap} className="action-stack">
            <Tooltip label="Reset design" position="left">
              <ActionIcon onClick={onReset} size={actionIconSize} variant="subtle" color="gray">
                <IconRefresh size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Background" position="left">
              <ActionIcon onClick={() => setBackgroundModalOpen(true)} size={actionIconSize} variant="subtle" color="gray">
                <IconPalette size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Try on in AR" position="left">
              <ActionIcon onClick={() => setTryOnModalOpen(true)} size={actionIconSize} variant="subtle" color="gray">
                <IconHandClick size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Center product" position="left">
              <ActionIcon onClick={onFocusProduct} size={actionIconSize} variant="subtle" color="gray">
                <IconFocus2 size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Focus center stone" position="left">
              <ActionIcon onClick={onFocusStone} size={actionIconSize} variant="subtle" color="gray">
                <IconDiamond size={20} stroke={1.5} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Capture screenshot" position="left">
              <ActionIcon onClick={onScreenshot} size={actionIconSize} variant="subtle" color="gray">
                <IconCamera size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={isRecording ? "Recording video..." : "Record presentation"} position="left">
              <ActionIcon onClick={onOpenRecordingModal} size={actionIconSize} variant="subtle" color={isRecording ? "red" : "gray"}>
                {isRecording ? <IconPlayerRecordFilled size={20} className="pulse-anim" /> : <IconVideo size={20} stroke={1.7} />}
              </ActionIcon>
            </Tooltip>
            <Tooltip label={showShadows ? 'Disable shadows' : 'Enable shadows'} position="left">
              <ActionIcon onClick={onToggleShadows} size={actionIconSize} variant="subtle" color="gray">
                {showShadows ? <IconMoon size={20} stroke={1.7} /> : <IconSun size={20} stroke={1.7} />}
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Share" position="left">
              <ActionIcon onClick={onShare} size={actionIconSize} variant="subtle" color="gray">
                <IconShare3 size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Fullscreen" position="left">
              <ActionIcon onClick={onFullscreen} size={actionIconSize} variant="subtle" color="gray">
                <IconMaximize size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
          </Stack>
        </Paper>

        <Box
          className="bottom-strip-container"
          style={bottomStripContainerStyle}
        >
          <BottomStepStrip
            sections={stripSections}
            activeSection={activeSection}
            onSectionChange={onSectionChange}
            options={activeSectionConfig.options}
            selectedId={activeSelection}
            onSelect={handleOptionSelect}
          />
        </Box>
      </Box>

      <TryOnQrModal opened={tryOnModalOpen} onClose={() => setTryOnModalOpen(false)} config={config} />

      <Modal
        opened={backgroundModalOpen}
        onClose={() => setBackgroundModalOpen(false)}
        title="Background"
        centered
        radius="lg"
        styles={{ title: { fontWeight: 600 } }}
      >
        <Stack gap="md">
          <Select
            label="Choose background"
            data={BACKGROUNDS.map((b) => ({ value: b.value, label: b.label }))}
            value={backgroundId}
            onChange={(v) => v && setBackgroundId(v as BackgroundId)}
          />
          <Paper radius="lg" p="md" style={{ background: activeBackground.css, border: '1px solid rgba(0,0,0,0.06)' }}>
            <Box style={{ height: 72 }} />
          </Paper>
          <Button onClick={() => setBackgroundModalOpen(false)} fullWidth color="dark" radius="md">
            Done
          </Button>
        </Stack>
      </Modal>

      <Modal opened={videoModalOpen} onClose={() => setVideoModalOpen(false)} title="Export Video Presentation" centered radius="lg" styles={{ title: { fontWeight: 600 } }}>
        <Stack gap="md">
          <Select
            label="Video Format"
            description="MP4 provides the best compatibility with social media, while WebM is best for web playback."
            data={[
              { value: 'webm', label: 'WebM (Better web compression)' },
              { value: 'mp4', label: 'MP4 (Best compatibility)' },
            ]}
            value={videoFormat}
            onChange={(v) => v && setVideoFormat(v)}
          />
          <Select
            label="Video Quality"
            data={[
              { value: '15000000', label: 'High (15 Mbps, Best for 4K)' },
              { value: '5000000', label: 'Medium (5 Mbps, Balanced)' },
              { value: '2000000', label: 'Low (2 Mbps, Smallest file)' },
            ]}
            value={videoQuality}
            onChange={(v) => v && setVideoQuality(v)}
          />
          <Button onClick={handleStartRecording} fullWidth mt="sm" color="dark" radius="md">
            Start Recording
          </Button>
        </Stack>
      </Modal>
    </Box>
  )
}

export default App
