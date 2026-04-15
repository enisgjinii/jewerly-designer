import { Box, Button, Paper, Stack, Text, Title } from '@mantine/core'
import { useMemo } from 'react'
import { normalizeConfig, MATERIALS, STONES, STYLES } from '../data/configOptions'
import { decodeTryOnConfigFromParam } from '../utils/tryOn'

const APP_SCHEME_URL = 'luxe-tryon://open' // change this to your real app scheme later
const IOS_STORE_URL = 'https://apps.apple.com/' // replace when you have the app
const ANDROID_STORE_URL = 'https://play.google.com/store' // replace when you have the app

export const TryOnLanding = () => {
  const config = useMemo(() => {
    const query = new URLSearchParams(window.location.search)
    const encoded = query.get('config')
    const partial = encoded ? decodeTryOnConfigFromParam(encoded) : null
    return normalizeConfig(partial)
  }, [])

  const deepLink = useMemo(() => {
    const query = new URLSearchParams(window.location.search)
    const configParam = query.get('config')
    return configParam ? `${APP_SCHEME_URL}?config=${encodeURIComponent(configParam)}` : APP_SCHEME_URL
  }, [])

  const materialLabel = MATERIALS.find((m) => m.id === config.material)?.label ?? 'Metal'
  const stoneLabel = STONES.find((s) => s.id === config.stone)?.label ?? 'Stone'
  const styleLabel = STYLES.find((s) => s.id === config.style)?.label ?? 'Style'

  return (
    <Box style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 18, background: '#efdedc' }}>
      <Paper radius="xl" p="xl" style={{ maxWidth: 520, width: '100%', background: 'rgba(255,255,255,0.72)' }}>
        <Stack gap="md">
          <Title order={2} style={{ letterSpacing: -0.2 }}>Open AR Try‑On</Title>
          <Text c="dimmed">
            This page hands your configuration to the mobile AR app for the best finger tracking, occlusion, and realism.
          </Text>

          <Paper radius="lg" p="md" style={{ background: 'rgba(255,255,255,0.65)' }}>
            <Stack gap={6}>
              <Text fw={600}>Selected design</Text>
              <Text size="sm" c="dimmed">
                {materialLabel} · {stoneLabel} · {styleLabel} · Size {config.size}
              </Text>
            </Stack>
          </Paper>

          <Button component="a" href={deepLink} size="md" radius="md" color="dark">
            Open in AR App
          </Button>

          <Stack gap={6}>
            <Text size="sm" c="dimmed">App not installed?</Text>
            <Button component="a" href={IOS_STORE_URL} variant="subtle" radius="md">
              Get it on iPhone (App Store)
            </Button>
            <Button component="a" href={ANDROID_STORE_URL} variant="subtle" radius="md">
              Get it on Android (Play Store)
            </Button>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  )
}

