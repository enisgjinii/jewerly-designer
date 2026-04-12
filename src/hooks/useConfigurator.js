import { useCallback, useMemo, useState } from 'react'
import { DEFAULT_CONFIG } from '../data/configOptions'
import { calculatePrice } from '../utils/pricing'

const STORAGE_KEY = 'luxe-jewelry-config-v1'

function decodeConfigFromUrl() {
  const query = new URLSearchParams(window.location.search)
  const encoded = query.get('config')
  if (!encoded) return null

  try {
    return JSON.parse(atob(encoded))
  } catch {
    return null
  }
}

export function useConfigurator() {
  const [config, setConfig] = useState(() => {
    const fromUrl = decodeConfigFromUrl()
    if (fromUrl) return { ...DEFAULT_CONFIG, ...fromUrl }

    const fromStorage = localStorage.getItem(STORAGE_KEY)
    if (!fromStorage) return DEFAULT_CONFIG

    try {
      return { ...DEFAULT_CONFIG, ...JSON.parse(fromStorage) }
    } catch {
      return DEFAULT_CONFIG
    }
  })

  const price = useMemo(() => calculatePrice(config), [config])

  const updateConfig = useCallback((key, value) => {
    setConfig((prev) => ({ ...prev, [key]: value }))
  }, [])

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_CONFIG)
  }, [])

  const saveConfig = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  }, [config])

  const shareConfig = useCallback(async () => {
    const encoded = btoa(JSON.stringify(config))
    const url = `${window.location.origin}${window.location.pathname}?config=${encoded}`

    if (navigator.share) {
      await navigator.share({
        title: 'My Jewelry Configuration',
        text: 'Check out this custom jewelry design.',
        url,
      })
      return url
    }

    await navigator.clipboard.writeText(url)
    return url
  }, [config])

  return {
    config,
    price,
    updateConfig,
    resetConfig,
    saveConfig,
    shareConfig,
  }
}
