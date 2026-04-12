import {
  Box,
  Card,
  Divider,
  Group,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Tabs,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core'
import { FINISHES, MATERIALS, STONES, STYLES } from '../data/configOptions'
import type { Config, ConfigKey, FinishId, MaterialId, StoneId, StyleId } from '../types/configurator'

interface SwatchChipProps {
  active: boolean
  label: string
  color: string
  onClick: () => void
}

const SwatchChip = ({ active, label, color, onClick }: SwatchChipProps) => {
  return (
    <UnstyledButton
      onClick={onClick}
      style={{
        borderRadius: 999,
        border: `1px solid ${active ? 'rgba(212,175,55,0.38)' : 'rgba(64,55,46,0.14)'}`,
        background: active ? 'rgba(212,175,55,0.16)' : 'transparent',
        padding: '8px 12px',
      }}
    >
      <Group gap={8} wrap="nowrap">
        <Box
          style={{
            width: 10,
            height: 10,
            borderRadius: '999px',
            background: color,
            border: '1px solid rgba(255,255,255,0.45)',
            boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
          }}
        />
        <Text size="sm" fw={active ? 600 : 500}>
          {label}
        </Text>
      </Group>
    </UnstyledButton>
  )
}

interface ControlPanelProps {
  tab: string | null
  onTabChange: (value: string | null) => void
  config: Config
  onChange: <K extends ConfigKey>(key: K, value: Config[K]) => void
}

export function ControlPanel({ tab, onTabChange, config, onChange }: ControlPanelProps) {
  const featuredStyles = STYLES.filter((style) => ['classic', 'halo', 'vintage'].includes(style.id))
  const featuredMaterials = MATERIALS.filter((item) => ['white-gold', 'yellow-gold', 'rose-gold'].includes(item.id))
  const featuredStones = STONES.filter((item) => ['diamond', 'emerald', 'ruby'].includes(item.id))

  return (
    <Card
      p={0}
      style={{
        height: '100%',
        background: 'rgba(255,255,255,0.7)',
        border: '1px solid rgba(64,55,46,0.14)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <Tabs value={tab} onChange={onTabChange} variant="pills" radius="xl" p="md">
        <Tabs.List grow>
          <Tabs.Tab value="design">Design</Tabs.Tab>
          <Tabs.Tab value="details">Details</Tabs.Tab>
          <Tabs.Tab value="personalize">Personalize</Tabs.Tab>
        </Tabs.List>

        <Box p="md" style={{ display: 'grid', gap: 24 }}>
          <Tabs.Panel value="design" pt="md">
            <Box>
              <Text size="xs" c="dimmed" tt="uppercase" fw={700} mb="sm">
                Metal
              </Text>
              <Group gap="sm">
                {featuredMaterials.map((item) => (
                  <SwatchChip
                    key={item.id}
                    label={item.label}
                    color={item.color}
                    active={config.material === item.id}
                    onClick={() => onChange('material', item.id as MaterialId)}
                  />
                ))}
              </Group>

              <Stack gap="sm" mt="md">
                <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
                  Gemstone
                </Text>
                <Group gap="sm">
                  {featuredStones.map((item) => (
                    <SwatchChip
                      key={item.id}
                      label={item.label}
                      color={item.color}
                      active={config.stone === item.id}
                      onClick={() => onChange('stone', item.id as StoneId)}
                    />
                  ))}
                </Group>
              </Stack>

              <Divider my="lg" />

              <Text size="xs" c="dimmed" tt="uppercase" fw={700} mb="sm">
                Basket Style
              </Text>
              <SimpleGrid cols={3} spacing="sm">
                {featuredStyles.map((style) => (
                  <UnstyledButton
                    key={style.id}
                    onClick={() => onChange('style', style.id as StyleId)}
                    style={{
                      borderRadius: 16,
                      border: `1px solid ${config.style === style.id ? 'rgba(108,117,255,0.38)' : 'rgba(64,55,46,0.14)'}`,
                      background: config.style === style.id ? 'rgba(108,117,255,0.08)' : 'rgba(255,255,255,0.82)',
                      padding: '12px 10px',
                      textAlign: 'center',
                    }}
                  >
                    <Text size="sm" fw={600}>
                      {style.label}
                    </Text>
                  </UnstyledButton>
                ))}
              </SimpleGrid>
            </Box>
          </Tabs.Panel>

          <Tabs.Panel value="details" pt="md">
            <Select
              label="Finish"
              value={config.finish}
              data={FINISHES.map((finish) => ({ value: finish.id, label: finish.label }))}
              onChange={(value) => {
                if (value) {
                  onChange('finish', value as FinishId)
                }
              }}
              searchable={false}
            />

            <Select
              label="Style"
              value={config.style}
              data={STYLES.map((style) => ({ value: style.id, label: style.label }))}
              onChange={(value) => {
                if (value) {
                  onChange('style', value as StyleId)
                }
              }}
              searchable={false}
              mt="md"
            />

            <Box mt="lg">
              <Group justify="space-between" mb="xs">
                <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
                  Size
                </Text>
                <Text size="sm">US {config.size}</Text>
              </Group>
              <Slider
                value={config.size}
                step={1}
                min={5}
                max={9}
                color="gold"
                onChange={(value) => onChange('size', value)}
              />
            </Box>
          </Tabs.Panel>

          <Tabs.Panel value="personalize" pt="md">
            <TextInput
              label="Engraving"
              value={config.engraving}
              onChange={(event) => onChange('engraving', event.currentTarget.value.slice(0, 24))}
              description="Up to 24 characters"
            />
            <Text size="sm" c="dimmed" mt="md">
              Engraving and premium detailing are reflected live in your total.
            </Text>
          </Tabs.Panel>
        </Box>
      </Tabs>
    </Card>
  )
}
