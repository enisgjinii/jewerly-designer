import { FINISHES, MATERIALS, STONES, STYLES, VARIANTS } from '../data/configOptions'
import type { Config, PriceBreakdown } from '../types/configurator'

const findById = <T extends { id: string }>(items: T[], id: string) => items.find((item) => item.id === id)

export function calculatePrice(config: Config): PriceBreakdown {
  const variant = findById(VARIANTS, config.variant)
  const material = findById(MATERIALS, config.material)
  const stone = findById(STONES, config.stone)
  const finish = findById(FINISHES, config.finish)
  const style = findById(STYLES, config.style)

  const engravingCost = config.engraving.trim().length > 0 ? 120 : 0
  const sizeCost = Math.max(config.size - 6, 0) * 55

  const subtotal =
    (variant?.basePrice ?? 0) +
    (material?.price ?? 0) +
    (stone?.price ?? 0) +
    (style?.price ?? 0) +
    engravingCost +
    sizeCost

  const finishMultiplier = finish?.multiplier ?? 1
  const total = Math.round(subtotal * finishMultiplier)

  return {
    subtotal,
    finishMultiplier,
    engravingCost,
    sizeCost,
    total,
  }
}

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)
