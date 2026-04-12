import type {
  BandId,
  Config,
  FinishId,
  FinishOption,
  MaterialId,
  MaterialOption,
  StoneId,
  StoneOption,
  StyleId,
  StyleOption,
  VariantId,
  VariantOption,
} from '../types/configurator'

export const MATERIALS: MaterialOption[] = [
  { id: 'yellow-gold', label: 'Yellow Gold', color: '#D4AF37', price: 400 },
  { id: 'white-gold', label: 'White Gold', color: '#C0C0C0', price: 380 },
  { id: 'rose-gold', label: 'Rose Gold', color: '#B76E79', price: 360 },
  { id: 'platinum', label: 'Platinum', color: '#E5E4E2', price: 520 },
]

export const STONES: StoneOption[] = [
  { id: 'diamond', label: 'Diamond', color: '#dff5ff', price: 820 },
  { id: 'emerald', label: 'Emerald', color: '#4FBF8A', price: 540 },
  { id: 'ruby', label: 'Ruby', color: '#B6334D', price: 520 },
  { id: 'sapphire', label: 'Sapphire', color: '#4266D1', price: 560 },
]

export const VARIANTS: VariantOption[] = [
  { id: 'ring', label: 'Signature Ring', basePrice: 1900 },
  { id: 'pendant', label: 'Luxe Pendant', basePrice: 1700 },
  { id: 'earring', label: 'Royale Earring', basePrice: 1650 },
]

export const FINISHES: FinishOption[] = [
  { id: 'mirror', label: 'Mirror Polish', multiplier: 1.16 },
  { id: 'brushed', label: 'Brushed', multiplier: 1.08 },
  { id: 'satin', label: 'Satin', multiplier: 1.03 },
]

export const STYLES: StyleOption[] = [
  { id: 'classic', label: 'Classic', price: 0 },
  { id: 'modern', label: 'Modern', price: 190 },
  { id: 'halo', label: 'Halo', price: 260 },
  { id: 'vintage', label: 'Vintage', price: 290 },
]

export const DEFAULT_CONFIG: Config = {
  variant: 'ring',
  material: 'white-gold',
  stone: 'diamond',
  size: 6,
  finish: 'mirror',
  engraving: '',
  style: 'halo',
  band: 'solitaire',
}

const MATERIAL_IDS = new Set<MaterialId>(MATERIALS.map(({ id }) => id))
const STONE_IDS = new Set<StoneId>(STONES.map(({ id }) => id))
const VARIANT_IDS = new Set<VariantId>(VARIANTS.map(({ id }) => id))
const FINISH_IDS = new Set<FinishId>(FINISHES.map(({ id }) => id))
const STYLE_IDS = new Set<StyleId>(STYLES.map(({ id }) => id))
const BAND_IDS = new Set<BandId>(['solitaire', 'alliance', 'baguette', 'pave', 'pave-side'])

const clampRingSize = (size: unknown) => {
  const numeric = Number(size)
  if (!Number.isFinite(numeric)) {
    return DEFAULT_CONFIG.size
  }

  return Math.min(9, Math.max(5, Math.round(numeric)))
}

const normalizeString = (value: unknown, fallback: string) =>
  typeof value === 'string' ? value : fallback

export const normalizeConfig = (input?: Partial<Config> | null): Config => ({
  variant: VARIANT_IDS.has(input?.variant as VariantId) ? (input?.variant as VariantId) : DEFAULT_CONFIG.variant,
  material: MATERIAL_IDS.has(input?.material as MaterialId)
    ? (input?.material as MaterialId)
    : DEFAULT_CONFIG.material,
  stone: STONE_IDS.has(input?.stone as StoneId) ? (input?.stone as StoneId) : DEFAULT_CONFIG.stone,
  size: clampRingSize(input?.size),
  finish: FINISH_IDS.has(input?.finish as FinishId) ? (input?.finish as FinishId) : DEFAULT_CONFIG.finish,
  engraving: normalizeString(input?.engraving, DEFAULT_CONFIG.engraving).slice(0, 24),
  style: STYLE_IDS.has(input?.style as StyleId) ? (input?.style as StyleId) : DEFAULT_CONFIG.style,
  band: BAND_IDS.has(input?.band as BandId) ? (input?.band as BandId) : DEFAULT_CONFIG.band,
})
