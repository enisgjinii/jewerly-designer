import { Box, Button, CopyButton, Group, Modal, Paper, Stack, Text } from '@mantine/core'
import QRCode from 'qrcode'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Config } from '../types/configurator'
import { buildTryOnUrl } from '../utils/tryOn'

interface TryOnQrModalProps {
  opened: boolean
  onClose: () => void
  config: Config
}

export const TryOnQrModal = ({ opened, onClose, config }: TryOnQrModalProps) => {
  const url = buildTryOnUrl(config)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)

  const qrOptions = useMemo(
    () => ({
      errorCorrectionLevel: 'M' as const,
      margin: 1,
      width: 220,
      color: { dark: '#111111', light: '#ffffff' },
    }),
    [],
  )

  useEffect(() => {
    if (!opened) return

    let cancelled = false
    setQrDataUrl(null)

    // Wait a tick so the modal content is fully mounted before drawing.
    requestAnimationFrame(() => {
      const canvas = canvasRef.current
      if (!canvas) return

      QRCode.toCanvas(canvas, url, qrOptions)
        .then(() => QRCode.toDataURL(url, qrOptions))
        .then((dataUrl) => {
          if (!cancelled) setQrDataUrl(dataUrl)
        })
        .catch((e: unknown) => {
          console.error('[TryOnQrModal] QR render failed', e)
        })
    })

    return () => {
      cancelled = true
    }
  }, [opened, qrOptions, url])

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      radius="lg"
      title="Try on in AR"
    >
      <Stack gap="md">
        <Text c="dimmed" size="sm">
          Scan this QR code with your phone to open the native AR app with the exact same ring configuration.
        </Text>

        <Paper radius="lg" p="md" style={{ background: 'rgba(255,255,255,0.65)' }}>
          <Group justify="center">
            <Box style={{ background: '#fff', padding: 12, borderRadius: 14 }}>
              <canvas ref={canvasRef} width={220} height={220} style={{ display: 'block' }} />
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR code"
                  width={1}
                  height={1}
                  style={{ position: 'absolute', left: -9999, top: -9999, width: 1, height: 1, opacity: 0 }}
                />
              ) : null}
            </Box>
          </Group>
        </Paper>

        <Group justify="space-between" align="center">
          <CopyButton value={url}>
            {({ copied, copy }) => (
              <Button variant="subtle" radius="md" onClick={copy}>
                {copied ? 'Copied link' : 'Copy link'}
              </Button>
            )}
          </CopyButton>
          <Button component="a" href={url} radius="md" color="dark">
            Open on this device
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

