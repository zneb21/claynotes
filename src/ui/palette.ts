import { colors } from '../data/db'

/** Ready colours. The first four have their own rendered clay; the rest are dyed the same way as a custom one. */
export const readyColors: { value: string; label: string }[] = [
  { value: 'sky', label: 'Blue' },
  { value: 'pink', label: 'Pink' },
  { value: 'sage', label: 'Green' },
  { value: 'sand', label: 'Yellow' },
  { value: '#cbbdea', label: 'Lilac' },
  { value: '#f7bd97', label: 'Peach' },
  { value: '#a5dcc6', label: 'Mint' },
  { value: '#ef8f7d', label: 'Coral' },
  { value: '#ca6180', label: 'Rose' },
  { value: '#4a97ab', label: 'Teal' },
  { value: '#5b8a5f', label: 'Forest' },
  { value: '#433f63', label: 'Night' },
]
const hexOf: Record<string, string> = { sky: '#9ed3dc', pink: '#fcb7c7', sage: '#cfe0bb', sand: '#efd993' }
export const toHex = (color: string) => hexOf[color] ?? color
export const isReady = (color: string) => readyColors.some((c) => c.value === color)
/** Has its own rendered clay in every theme. */
export const isNamed = (color: string) => (colors as readonly string[]).includes(color)

/** The same hue at night: deep enough for pale text, whatever colour was chosen. */
export function atNight(hex: string) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  // Taking out some of the white keeps pastels from turning grey.
  const pure = rgb.map((v) => v - Math.min(...rgb) * 0.45)
  const bright = Math.hypot(pure[0]! * 0.55, pure[1]! * 0.83, pure[2]! * 0.27)
  const k = Math.min(1.2, 82 / Math.max(1, bright))
  return `#${pure.map((v) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0')).join('')}`
}

/** Black or white, whichever is easier to read on this colour. One of them always reaches 4.5 to 1. */
export function textOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff'
}
