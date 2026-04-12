export const MATERIALS = [
  { id: 'yellow-gold', label: 'Yellow Gold', color: '#D4AF37', price: 400 },
  { id: 'white-gold', label: 'White Gold', color: '#C0C0C0', price: 380 },
  { id: 'rose-gold', label: 'Rose Gold', color: '#B76E79', price: 360 },
  { id: 'platinum', label: 'Platinum', color: '#E5E4E2', price: 520 },
]

export const STONES = [
  { id: 'diamond', label: 'Diamond', color: '#dff5ff', price: 820 },
  { id: 'emerald', label: 'Emerald', color: '#4FBF8A', price: 540 },
  { id: 'ruby', label: 'Ruby', color: '#B6334D', price: 520 },
  { id: 'sapphire', label: 'Sapphire', color: '#4266D1', price: 560 },
]

export const VARIANTS = [
  { id: 'ring', label: 'Signature Ring', basePrice: 1900 },
  { id: 'pendant', label: 'Luxe Pendant', basePrice: 1700 },
  { id: 'earring', label: 'Royale Earring', basePrice: 1650 },
]

export const FINISHES = [
  { id: 'mirror', label: 'Mirror Polish', multiplier: 1.16 },
  { id: 'brushed', label: 'Brushed', multiplier: 1.08 },
  { id: 'satin', label: 'Satin', multiplier: 1.03 },
]

export const STYLES = [
  { id: 'classic', label: 'Classic', price: 0 },
  { id: 'modern', label: 'Modern', price: 190 },
  { id: 'halo', label: 'Halo', price: 260 },
  { id: 'vintage', label: 'Vintage', price: 290 },
]

export const DEFAULT_CONFIG = {
  variant: 'ring',
  material: 'white-gold',
  stone: 'diamond',
  size: 6,
  finish: 'mirror',
  engraving: '',
  style: 'classic',
  band: 'solitaire',
}
