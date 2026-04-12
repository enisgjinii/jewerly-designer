import { Box, Paper, Progress, Stack, Text, Title } from '@mantine/core'

interface LoadingScreenProps {
  progress: number
}

export function LoadingScreen({ progress }: LoadingScreenProps) {
  return (
    <Box
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 20,
        display: 'grid',
        placeItems: 'center',
        background:
          'radial-gradient(circle at 30% 20%, rgba(212,175,55,0.22), rgba(8,7,11,0.96) 62%)',
      }}
    >
      <Paper
        p="xl"
        style={{
          width: 'min(360px, 70vw)',
          textAlign: 'center',
          background: 'rgba(17, 16, 22, 0.52)',
          border: '1px solid rgba(255,255,255,0.08)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <Stack gap="md">
          <Title order={3} c="white">
            Maison Lumière
          </Title>
          <Text c="rgba(255,255,255,0.66)" size="xs" tt="uppercase" style={{ letterSpacing: '0.22em' }}>
            CRAFTING YOUR SIGNATURE PIECE
          </Text>
          <Progress value={progress} radius="xl" size="lg" color="gold" striped animated />
        </Stack>
      </Paper>
    </Box>
  )
}
