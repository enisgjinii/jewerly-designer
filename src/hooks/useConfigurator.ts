import { useCallback, useMemo, useState } from 'react'
import { DEFAULT_CONFIG, normalizeConfig } from '../data/configOptions'
import { calculatePrice } from '../utils/pricing'
import type { Config, ConfigKey } from '../types/configurator'

const STORAGE_KEY = 'luxe-jewelry-config-v3'

function decodeConfigFromUrl(): Config | null {
  const query = new URLSearchParams(window.location.search)
  const encoded = query.get('config')
  if (!encoded) return null

  try {
    return normalizeConfig(JSON.parse(atob(encoded)) as Partial<Config>)
  } catch {
    return null
  }
}

function loadConfigFromStorage(): Config | null {
  const fromStorage = localStorage.getItem(STORAGE_KEY)
  if (!fromStorage) return null

  try {
    return normalizeConfig(JSON.parse(fromStorage) as Partial<Config>)
  } catch {
    return null
  }
}

export function useConfigurator() {
  const [config, setConfig] = useState<Config>(() => {
    return decodeConfigFromUrl() ?? loadConfigFromStorage() ?? DEFAULT_CONFIG
  })

  const price = useMemo(() => calculatePrice(config), [config])

  const updateConfig = useCallback(<K extends ConfigKey>(key: K, value: Config[K]) => {
    setConfig((previous) => {
      if (previous[key] === value) {
        return previous
      }

      const next = normalizeConfig({ ...previous, [key]: value })
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const resetConfig = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CONFIG))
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
