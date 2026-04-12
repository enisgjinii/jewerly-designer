import { Box, Group, Paper, SegmentedControl, UnstyledButton } from '@mantine/core'

function BasketGlyph({ kind, active }) {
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
}

function OptionTile({ option, isActive, onClick }) {
  const isSwatch = option.uiType === 'swatch'
  const isBasket = option.uiType === 'basket'
  const isRingSize = option.uiType === 'ring-size'

  return (
    <UnstyledButton
      onClick={onClick}
      aria-label={option.label}
      style={{
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <Box
        style={{
          width: 42,
          height: 42,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          border: `2px solid ${isActive ? '#6c75ff' : 'rgba(50,50,50,0.08)'}`,
          background: isSwatch
            ? option.swatchBackground ?? `radial-gradient(circle at 30% 26%, rgba(255,255,255,0.92), ${option.color})`
            : isBasket || isRingSize
              ? '#ffffff'
              : isActive
              ? 'linear-gradient(180deg, #ffffff, #f1efeb)'
              : 'linear-gradient(180deg, #fbfaf8, #efebe6)',
          boxShadow: isActive
            ? '0 0 0 3px rgba(108,117,255,0.14), 0 10px 26px rgba(31,31,31,0.12)'
            : '0 8px 22px rgba(31,31,31,0.08)',
          color: '#4a433c',
          fontSize: 12,
          fontWeight: 600,
          transition: 'all 0.22s ease',
        }}
      >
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
  )
}

export function BottomStepStrip({ sections, activeSection, onSectionChange, options, selectedId, onSelect }) {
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
        shadow="xs"
        style={{
          background: 'rgba(255,255,255,0.82)',
          backdropFilter: 'blur(14px)',
          border: '1px solid rgba(25,25,25,0.05)',
        }}
      >
        <Group gap={18} justify="center" wrap="nowrap">
          {options.map((option) => (
            <OptionTile
              key={option.id}
              option={option}
              isActive={selectedId === option.id}
              onClick={() => onSelect(option.id)}
            />
          ))}
        </Group>
      </Paper>

      <Paper
        radius="xl"
        p={6}
        shadow="xs"
        style={{
          background: 'rgba(255,255,255,0.88)',
          backdropFilter: 'blur(14px)',
          border: '1px solid rgba(25,25,25,0.05)',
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
              background: 'linear-gradient(180deg, #ffffff 0%, #f0ede8 100%)',
              border: '1px solid rgba(30,30,30,0.06)',
              boxShadow: '0 10px 18px rgba(35,35,35,0.08)',
            },
            label: {
              color: '#6a645e',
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
