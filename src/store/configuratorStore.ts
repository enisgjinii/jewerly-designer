import { create } from 'zustand'
import { DEFAULT_CONFIG, normalizeConfig } from '../data/configOptions'
import { calculatePrice } from '../utils/pricing'
import type { Config, ConfigKey, PriceBreakdown } from '../types/configurator'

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
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    return normalizeConfig(JSON.parse(raw) as Partial<Config>)
  } catch {
    return null
  }
}

function persistConfig(config: Config) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
}

interface ConfiguratorState {
  config: Config
  price: PriceBreakdown
  updateConfig: <K extends ConfigKey>(key: K, value: Config[K]) => void
  resetConfig: () => void
  shareConfig: () => Promise<string>
}

export const useConfiguratorStore = create<ConfiguratorState>((set, get) => {
  const initialConfig = decodeConfigFromUrl() ?? loadConfigFromStorage() ?? DEFAULT_CONFIG

  return {
    config: initialConfig,
    price: calculatePrice(initialConfig),

    updateConfig: <K extends ConfigKey>(key: K, value: Config[K]) => {
      const previous = get().config
      if (previous[key] === value) return
      const next = normalizeConfig({ ...previous, [key]: value })
      persistConfig(next)
      set({ config: next, price: calculatePrice(next) })
    },

    resetConfig: () => {
      persistConfig(DEFAULT_CONFIG)
      set({ config: DEFAULT_CONFIG, price: calculatePrice(DEFAULT_CONFIG) })
    },

    shareConfig: async () => {
      const { config } = get()
      const encoded = btoa(JSON.stringify(config))
      const url = `${window.location.origin}${window.location.pathname}?config=${encoded}`
      if (navigator.share) {
        await navigator.share({ title: 'My Jewelry Configuration', text: 'Check out this custom jewelry design.', url })
        return url
      }
      await navigator.clipboard.writeText(url)
      return url
    },
  }
})
