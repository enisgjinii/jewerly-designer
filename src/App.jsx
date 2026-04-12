import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import {
  ActionIcon,
  Box,
  Button,
  Divider,
  Drawer,
  Group,
  Paper,
  Stack,
  Tooltip,
  Text,
  Title,
} from '@mantine/core'
import {
  IconCamera,
  IconDeviceFloppy,
  IconFocus2,
  IconMaximize,
  IconRefresh,
  IconSettings,
  IconShare3,
} from '@tabler/icons-react'
import { notifications } from '@mantine/notifications'
import { ControlPanel } from './components/ControlPanel'
import { BottomStepStrip } from './components/BottomStepStrip'
import { useConfigurator } from './hooks/useConfigurator'
import { MATERIALS, STONES, VARIANTS } from './data/configOptions'
import { formatCurrency } from './utils/pricing'

const PlayCanvasViewer = lazy(() =>
  import('./components/PlayCanvasViewer').then((module) => ({ default: module.PlayCanvasViewer })),
)

function App() {
  const { config, price, updateConfig, resetConfig, saveConfig, shareConfig } = useConfigurator()
  const viewerRef = useRef(null)

  const [tab, setTab] = useState('design')
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('metal')

  const selectedVariant = useMemo(
    () => VARIANTS.find((item) => item.id === config.variant),
    [config.variant],
  )
  const selectedMaterial = useMemo(
    () => MATERIALS.find((item) => item.id === config.material),
    [config.material],
  )
  const selectedStone = useMemo(() => STONES.find((item) => item.id === config.stone), [config.stone])

  const featuredMaterials = useMemo(
    () => MATERIALS.filter((item) => ['silver', 'gold', 'rose-gold'].includes(item.id)),
    [],
  )

  const featuredStones = useMemo(
    () => STONES.filter((item) => ['diamond', 'emerald', 'ruby'].includes(item.id)),
    [],
  )

  const showToast = (message, color = 'dark') => {
    notifications.show({
      message,
      color,
      radius: 'xl',
      autoClose: 2200,
    })
  }

  const sections = useMemo(
    () => [
      {
        id: 'metal',
        label: 'Metal',
        key: 'material',
        options: featuredMaterials.map((item) => ({
          ...item,
          uiType: 'swatch',
          swatchBackground:
            item.id === 'silver'
              ? 'radial-gradient(circle at 30% 26%, #ffffff, #c8c9ce 68%, #f5f5f6 100%)'
              : item.id === 'gold'
                ? 'radial-gradient(circle at 30% 26%, #fff8d5, #d4af37 68%, #f0d98e 100%)'
                : 'radial-gradient(circle at 30% 26%, #f8e3de, #b76e79 68%, #d5a3a7 100%)',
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
          { id: 'classic', label: 'Solitaire', uiType: 'basket', iconKind: 'classic' },
          { id: 'halo', label: 'Halo', uiType: 'basket', iconKind: 'halo' },
          { id: 'vintage', label: 'Pear', uiType: 'basket', iconKind: 'pear' },
        ],
      },
      {
        id: 'ring',
        label: 'Ring',
        key: 'size',
        options: [5, 6, 7, 8, 9].map((size) => ({
          id: size,
          label: `US ${size}`,
          uiType: 'ring-size',
          ringScale: 0.45 + (size - 5) * 0.12,
        })),
      },
    ],
    [featuredMaterials, featuredStones],
  )

  const onSave = () => {
    saveConfig()
    showToast('Configuration saved to this device.', 'gold')
  }

  const onReset = () => {
    resetConfig()
    showToast('Configuration reset to atelier defaults.', 'gold')
  }

  const onShare = async () => {
    try {
      const shareUrl = await shareConfig()
      showToast(`Share ready: ${shareUrl.slice(0, 42)}...`, 'stone')
    } catch {
      showToast('Unable to share right now. Please try again.', 'rose')
    }
  }

  const onScreenshot = () => {
    const image = viewerRef.current?.captureScreenshot()
    if (!image) {
      showToast('Screenshot unavailable.', 'rose')
      return
    }

    const link = document.createElement('a')
    link.href = image
    link.download = 'engagement-ring-configurator.png'
    link.click()
    showToast('Screenshot exported successfully.', 'gold')
  }

  const onFullscreen = async () => {
    await viewerRef.current?.toggleFullscreen()
  }

  const activeSectionConfig = sections.find((section) => section.id === activeSection) ?? sections[0]
  const activeSelection = config[activeSectionConfig.key]

  return (
    <Box style={{ minHeight: '100vh', background: '#f8f7f4' }}>
      <Box style={{ position: 'relative', height: '100vh', minHeight: 540, background: '#f8f7f4' }}>
        <Suspense fallback={null}>
          <PlayCanvasViewer ref={viewerRef} config={config} stageVariant="editorial" />
        </Suspense>

        <Stack
          gap={14}
          style={{
            position: 'absolute',
            right: 28,
            top: '50%',
            transform: 'translateY(-50%)',
          }}
        >
          <Tooltip label="Advanced options" position="left">
            <ActionIcon onClick={() => setAdvancedOpen(true)} size="lg" variant="subtle" color="gray">
              <IconSettings size={20} stroke={1.7} />
            </ActionIcon>
          </Tooltip>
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
          <Tooltip label="Capture screenshot" position="left">
            <ActionIcon onClick={onScreenshot} size="lg" variant="subtle" color="gray">
              <IconCamera size={20} stroke={1.7} />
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

        <Box
          style={{
            position: 'absolute',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10,
          }}
        >
          <BottomStepStrip
            sections={sections.map(({ id, label }) => ({ value: id, label }))}
            activeSection={activeSection}
            onSectionChange={setActiveSection}
            options={activeSectionConfig.options}
            selectedId={activeSelection}
            onSelect={(id) => updateConfig(activeSectionConfig.key, id)}
          />
        </Box>
      </Box>

      <Drawer
        position="right"
        opened={advancedOpen}
        onClose={() => setAdvancedOpen(false)}
        size="md"
        padding="md"
        title={<Text fw={700}>Advanced Customization</Text>}
        styles={{
          content: { background: '#faf8f4' },
          header: { background: 'transparent', color: '#201d1a' },
          title: { color: '#201d1a' },
          close: { color: '#201d1a' },
          body: { paddingTop: 4 },
        }}
      >
        <Stack gap="md" p="xs">
          <ControlPanel tab={tab} onTabChange={setTab} config={config} onChange={updateConfig} />

          <Paper
            p="lg"
            style={{
              border: '1px solid rgba(212,175,55,.18)',
              background: 'rgba(255,255,255,0.78)',
              color: '#201d1a',
            }}
          >
            <Text size="sm" c="rgba(32,29,26,0.58)">
              {selectedVariant?.label} · {selectedMaterial?.label} · {selectedStone?.label}
            </Text>
            <Divider my="sm" color="rgba(32,29,26,0.08)" />
            <Group justify="space-between">
              <Text c="rgba(32,29,26,0.58)">Subtotal</Text>
              <Text>{formatCurrency(price.subtotal)}</Text>
            </Group>
            <Group justify="space-between" mt="xs">
              <Text c="rgba(32,29,26,0.58)">Finish Factor</Text>
              <Text>× {price.finishMultiplier.toFixed(2)}</Text>
            </Group>
            <Group justify="space-between" mt="sm">
              <Title order={4}>Total</Title>
              <Title order={4} c="var(--mantine-color-gold-4)">
                {formatCurrency(price.total)}
              </Title>
            </Group>
          </Paper>

          <Group gap="sm">
            <Button leftSection={<IconDeviceFloppy size={16} />} variant="gradient" onClick={onSave}>
              Save
            </Button>
            <Button leftSection={<IconRefresh size={16} />} variant="light" color="gold" onClick={onReset}>
              Reset
            </Button>
            <Button leftSection={<IconShare3 size={16} />} variant="light" color="stone" onClick={onShare}>
              Share
            </Button>
          </Group>
        </Stack>
      </Drawer>
    </Box>
  )
}

export default App
