export type MaterialId = 'yellow-gold' | 'white-gold' | 'rose-gold' | 'platinum'
export type StoneId = 'diamond' | 'emerald' | 'ruby' | 'sapphire'
export type VariantId = 'ring' | 'pendant' | 'earring'
export type FinishId = 'mirror' | 'brushed' | 'satin'
export type StyleId = 'classic' | 'modern' | 'halo' | 'vintage'
export type BandId = 'solitaire' | 'alliance' | 'baguette' | 'pave' | 'pave-side'

export interface MaterialOption {
  id: MaterialId
  label: string
  color: string
  price: number
}

export interface StoneOption {
  id: StoneId
  label: string
  color: string
  price: number
}

export interface VariantOption {
  id: VariantId
  label: string
  basePrice: number
}

export interface FinishOption {
  id: FinishId
  label: string
  multiplier: number
}

export interface StyleOption {
  id: StyleId
  label: string
  price: number
}

export interface Config {
  variant: VariantId
  material: MaterialId
  stone: StoneId
  size: number
  finish: FinishId
  engraving: string
  style: StyleId
  band: BandId
}

export interface PriceBreakdown {
  subtotal: number
  finishMultiplier: number
  engravingCost: number
  sizeCost: number
  total: number
}

export type ConfigKey = keyof Config

export type BottomOptionId = string | number
export type BottomOptionUiType = 'swatch' | 'basket' | 'ring-size'
export type BasketIconKind = 'classic' | 'halo' | 'pear'

export interface BottomStripOption {
  id: BottomOptionId
  label: string
  uiType: BottomOptionUiType
  swatchImage?: string
  swatchBackground?: string
  color?: string
  iconKind?: BasketIconKind
  ringScale?: number
}

export type ConfigurableSectionKey = 'material' | 'stone' | 'style' | 'band'
export type ConfigurableSectionId = 'metal' | 'gem' | 'basket' | 'ring'

export interface BottomStripSection {
  id: ConfigurableSectionId
  label: string
  key: ConfigurableSectionKey
  options: BottomStripOption[]
}
