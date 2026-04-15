import { Box, Group, Paper, SegmentedControl, Tooltip, UnstyledButton } from '@mantine/core'
import { memo, useCallback, useMemo } from 'react'
import type {
  BasketIconKind,
  BottomOptionId,
  BottomStripOption,
} from '../types/configurator'

interface BasketGlyphProps {
  kind?: BasketIconKind
  active: boolean
}

const BasketGlyph = memo(function BasketGlyph({ kind = 'classic', active }: BasketGlyphProps) {
  const lineColor = active ? '#6c75ff' : 'rgba(84, 78, 71, 0.72)'

  return (
    <Box style={{ position: 'relative', width: 22, height: 22 }}>
      <Box
        style={{
          position: 'absolute',
          left: '50%',
          top: kind === 'pear' ? 3 : 2,
          transform: kind === 'pear' ? 'translateX(-50%) rotate(45deg)' : 'translateX(-50%)',
          width: kind === 'halo' ? 10 : 8,
          height: kind === 'pear' ? 10 : 8,
          borderRadius: kind === 'pear' ? '50% 50% 50% 0' : kind === 'halo' ? 5 : '50%',
          border: `1.5px solid ${lineColor}`,
          background: active ? 'rgba(108,117,255,0.08)' : 'transparent',
        }}
      />
      <Box
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 4,
          transform: 'translateX(-50%)',
          width: kind === 'classic' ? 12 : kind === 'halo' ? 14 : 10,
          height: 7,
          borderTop: `1.5px solid ${lineColor}`,
          borderLeft: `1.5px solid ${lineColor}`,
          borderRight: `1.5px solid ${lineColor}`,
          borderRadius: '8px 8px 2px 2px',
        }}
      />
    </Box>
  )
})

const TOOLTIP_STYLES = {
  tooltip: {
    background: 'rgba(20,18,15,0.78)',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
    color: '#fff',
    fontSize: 12,
    fontWeight: 500,
    borderRadius: 8,
    padding: '4px 10px',
    border: '1px solid rgba(255,255,255,0.1)',
  },
  arrow: {
    background: 'rgba(20,18,15,0.78)',
    border: '1px solid rgba(255,255,255,0.1)',
  },
} as const

interface OptionTileProps {
  option: BottomStripOption
  isActive: boolean
  onClick: (id: BottomOptionId) => void
}

const OptionTile = memo(function OptionTile({ option, isActive, onClick }: OptionTileProps) {
  const isSwatch = option.uiType === 'swatch'
  const isBasket = option.uiType === 'basket'
  const isRingSize = option.uiType === 'ring-size'
  const handleClick = useCallback(() => onClick(option.id), [onClick, option.id])

  const tileStyle = useMemo(() => {
    const swatchBackground =
      option.id === 'diamond'
        ? 'radial-gradient(circle at 30% 26%, rgba(255,255,255,0.92), #ffffff)'
        : undefined

    return {
      width: 42,
      height: 42,
      borderRadius: '50%',
      display: 'grid',
      placeItems: 'center',
      border: `2px solid ${isActive ? '#6c75ff' : 'rgba(50,50,50,0.08)'}`,
      background:
        isSwatch && option.swatchImage
          ? `url(${option.swatchImage}) center/cover no-repeat`
          : isSwatch
            ? (option.swatchBackground ??
              swatchBackground ??
              `radial-gradient(circle at 30% 26%, rgba(255,255,255,0.92), ${option.color ?? '#ffffff'})`)
            : 'rgba(255,255,255,0.28)',
      backdropFilter: isSwatch ? undefined : 'blur(10px)',
      WebkitBackdropFilter: isSwatch ? undefined : 'blur(10px)',
      boxShadow: isActive
        ? '0 0 0 3px rgba(108,117,255,0.14), 0 10px 26px rgba(31,31,31,0.12)'
        : '0 8px 22px rgba(31,31,31,0.08)',
      color: '#4a433c',
      fontSize: 12,
      fontWeight: 600,
      transition: 'all 0.22s ease',
    } as const
  }, [isActive, isSwatch, option.color, option.id, option.swatchBackground, option.swatchImage])

  return (
    <Tooltip
      label={option.label}
      position="top"
      withArrow
      arrowSize={6}
      offset={8}
      styles={TOOLTIP_STYLES}
    >
      <UnstyledButton
        onClick={handleClick}
        aria-label={option.label}
        style={{
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Box style={tileStyle}>
          {isBasket ? <BasketGlyph kind={option.iconKind} active={isActive} /> : null}
          {isRingSize ? (
            <Box
              style={{
                width: `${14 + (option.ringScale ?? 0.5) * 10}px`,
                height: `${14 + (option.ringScale ?? 0.5) * 10}px`,
                borderRadius: '50%',
                border: `1.5px solid ${isActive ? '#6c75ff' : 'rgba(94, 88, 81, 0.45)'}`,
              }}
            />
          ) : null}
        </Box>
      </UnstyledButton>
    </Tooltip>
  )
})

interface BottomStepStripProps {
  sections: Array<{ value: string; label: string }>
  activeSection: string
  onSectionChange: (value: string) => void
  options: BottomStripOption[]
  selectedId: BottomOptionId
  onSelect: (value: BottomOptionId) => void
}

export function BottomStepStrip({
  sections,
  activeSection,
  onSectionChange,
  options,
  selectedId,
  onSelect,
}: BottomStepStripProps) {
  const handleSelect = useCallback((id: BottomOptionId) => onSelect(id), [onSelect])

  return (
    <Box
      style={{
        display: 'grid',
        justifyItems: 'center',
        gap: 12,
      }}
    >
      <Paper
        radius="xl"
        px="lg"
        py="sm"
        style={{
          background: 'rgba(255,255,255,0.12)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: '1px solid rgba(255,255,255,0.35)',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.5)',
        }}
      >
        <Group gap={18} justify="center" wrap="nowrap" className="bottom-strip-group">
          {options.map((option) => (
            <OptionTile
              key={option.id}
              option={option}
              isActive={selectedId === option.id}
              onClick={handleSelect}
            />
          ))}
        </Group>
      </Paper>

      <Paper
        radius="xl"
        p={6}
        className="bottom-segment-container"
        style={{
          background: 'rgba(255,255,255,0.12)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: '1px solid rgba(255,255,255,0.35)',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.5)',
        }}
      >
        <SegmentedControl
          value={activeSection}
          onChange={onSectionChange}
          radius="xl"
          size="md"
          data={sections}
          styles={{
            root: { background: 'transparent' },
            indicator: {
              background: 'rgba(255,255,255,0.55)',
              border: '1px solid rgba(255,255,255,0.6)',
              boxShadow: '0 2px 12px rgba(35,35,35,0.10)',
              backdropFilter: 'blur(8px)',
            },
            label: {
              color: 'rgba(30,26,22,0.72)',
              fontSize: 13,
              paddingInline: 20,
              paddingBlock: 8,
            },
            innerLabel: {
              fontWeight: 500,
            },
          }}
        />
      </Paper>
    </Box>
  )
}
