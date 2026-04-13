import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { ActionIcon, Box, Stack, Tooltip, Paper, Modal, Select, Button } from '@mantine/core'
import { IconCamera, IconFocus2, IconMaximize, IconRefresh, IconShare3, IconSun, IconMoon, IconVideo, IconPlayerRecordFilled, IconDiamond } from '@tabler/icons-react'
import { notifications } from '@mantine/notifications'
import { BottomStepStrip } from './components/BottomStepStrip'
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

function App() {
  const { config, updateConfig, resetConfig, shareConfig } = useConfiguratorStore()
  const viewerRef = useRef<PlayCanvasViewerHandle | null>(null)
  const [activeSection, setActiveSection] = useState<ConfigurableSectionId>('metal')
  const [showShadows, setShowShadows] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [videoModalOpen, setVideoModalOpen] = useState(false)
  const [videoFormat, setVideoFormat] = useState('webm')
  const [videoQuality, setVideoQuality] = useState('5000000')

  const handleStartRecording = () => {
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
  }

  const featuredMaterials = useMemo(
    () => MATERIALS.filter((item) => ['white-gold', 'yellow-gold', 'rose-gold'].includes(item.id)),
    [],
  )

  const featuredStones = useMemo(
    () => STONES.filter((item) => ['diamond', 'emerald', 'ruby'].includes(item.id)),
    [],
  )

  const showToast = (message: string, color = 'dark') => {
    notifications.show({ message, color, radius: 'xl', autoClose: 2200 })
  }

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

  const onReset = () => {
    resetConfig()
    setActiveSection('metal')
    viewerRef.current?.replayIntro()
    showToast('Configuration reset to atelier defaults.', 'gold')
  }

  const onShare = async () => {
    try {
      const url = await shareConfig()
      showToast(`Share ready: ${url.slice(0, 42)}...`, 'stone')
    } catch {
      showToast('Unable to share right now. Please try again.', 'rose')
    }
  }

  const onScreenshot = () => {
    const image = viewerRef.current?.captureScreenshot()
    if (!image) { showToast('Screenshot unavailable.', 'rose'); return }
    const link = document.createElement('a')
    link.href = image
    link.download = 'engagement-ring-configurator.png'
    link.click()
    showToast('Screenshot exported successfully.', 'gold')
  }

  const onFullscreen = async () => { await viewerRef.current?.toggleFullscreen() }

  const activeSectionConfig = sections.find((s) => s.id === activeSection) ?? sections[0]
  const activeSelection = config[activeSectionConfig.key]

  const handleOptionSelect = (id: BottomOptionId) => {
    if (typeof id !== 'string') return
    switch (activeSectionConfig.key) {
      case 'material': updateConfig('material', id as MaterialId); break
      case 'stone': updateConfig('stone', id as StoneId); break
      case 'style': updateConfig('style', id as StyleId); break
      case 'band': updateConfig('band', id as BandId); break
    }
  }

  return (
    <Box style={{ minHeight: '100vh', background: '#efdedc' }}>
      <Box style={{ position: 'relative', height: '100vh', minHeight: 540, background: '#efdedc' }}>
        <Suspense fallback={null}>
          <PlayCanvasViewer ref={viewerRef} config={config} showShadows={showShadows} />
        </Suspense>

        <Paper
          radius="xl"
          p="xs"
          style={{
            position: 'absolute',
            right: 28,
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'rgba(255,255,255,0.12)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: '1px solid rgba(255,255,255,0.35)',
            boxShadow: '0 4px 24px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.5)',
          }}
        >
          <Stack gap={10}>
            <Tooltip label="Reset design" position="left">
              <ActionIcon onClick={onReset} size="lg" variant="subtle" color="gray">
                <IconRefresh size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Center product" position="left">
              <ActionIcon onClick={() => viewerRef.current?.focusProduct()} size="lg" variant="subtle" color="gray">
                <IconFocus2 size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Focus center stone" position="left">
              <ActionIcon onClick={() => viewerRef.current?.focusStone()} size="lg" variant="subtle" color="gray">
                <IconDiamond size={20} stroke={1.5} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Capture screenshot" position="left">
              <ActionIcon onClick={onScreenshot} size="lg" variant="subtle" color="gray">
                <IconCamera size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={isRecording ? "Recording video..." : "Record presentation"} position="left">
              <ActionIcon onClick={() => !isRecording && setVideoModalOpen(true)} size="lg" variant="subtle" color={isRecording ? "red" : "gray"}>
                {isRecording ? <IconPlayerRecordFilled size={20} className="pulse-anim" /> : <IconVideo size={20} stroke={1.7} />}
              </ActionIcon>
            </Tooltip>
            <Tooltip label={showShadows ? 'Disable shadows' : 'Enable shadows'} position="left">
              <ActionIcon onClick={() => setShowShadows(s => !s)} size="lg" variant="subtle" color="gray">
                {showShadows ? <IconMoon size={20} stroke={1.7} /> : <IconSun size={20} stroke={1.7} />}
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Share" position="left">
              <ActionIcon onClick={onShare} size="lg" variant="subtle" color="gray">
                <IconShare3 size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Fullscreen" position="left">
              <ActionIcon onClick={onFullscreen} size="lg" variant="subtle" color="gray">
                <IconMaximize size={20} stroke={1.7} />
              </ActionIcon>
            </Tooltip>
          </Stack>
        </Paper>

        <Box
          style={{ position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 10 }}
        >
          <BottomStepStrip
            sections={sections.map(({ id, label }) => ({ value: id, label }))}
            activeSection={activeSection}
            onSectionChange={(value) => setActiveSection(value as ConfigurableSectionId)}
            options={activeSectionConfig.options}
            selectedId={activeSelection}
            onSelect={handleOptionSelect}
          />
        </Box>
      </Box>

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
