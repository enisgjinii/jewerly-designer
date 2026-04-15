import type { Config } from '../types/configurator'

// URL-safe base64 (no padding) keeps QR shorter + link-friendly.
const base64UrlEncode = (input: string): string => {
  const b64 = btoa(input)
  return b64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

const base64UrlDecode = (input: string): string => {
  const padded = input.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(input.length / 4) * 4, '=')
  return atob(padded)
}

export const encodeTryOnConfigToParam = (config: Config): string => {
  return base64UrlEncode(JSON.stringify(config))
}

export const decodeTryOnConfigFromParam = (encoded: string): Partial<Config> | null => {
  try {
    return JSON.parse(base64UrlDecode(encoded)) as Partial<Config>
  } catch {
    return null
  }
}

export const buildTryOnUrl = (config: Config): string => {
  const encoded = encodeTryOnConfigToParam(config)
  return `${window.location.origin}/tryon?config=${encoded}`
}

