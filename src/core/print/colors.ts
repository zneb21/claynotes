const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`

/** `amount` 0 keeps the first colour and 1 gives the second. */
export const mix = (a: string, b: string, amount: number) => toHex(channels(a).map((v, i) => v + (channels(b)[i]! - v) * amount))

function light(hex: string) {
  const [r, g, b] = channels(hex).map((n) => {
    const v = n / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string) {
  const [x, y] = [light(a), light(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

export const INK = '#2b2530'

/** One subject colour as everything a page needs. Words stay readable whatever colour was picked. */
export function pageColors(accent: string) {
  let tint = accent
  while (contrast(tint, INK) < 9) tint = mix(tint, '#ffffff', 0.12)
  const pale = mix(tint, '#ffffff', 0.7)
  // Taking out some of the white first keeps a pastel from turning grey.
  const rgb = channels(accent)
  let deep = toHex(rgb.map((v) => v - Math.min(...rgb) * 0.5))
  while (contrast(deep, pale) < 4.6) deep = mix(deep, '#000000', 0.06)
  return { accent, tint, pale, edge: mix(tint, deep, 0.3), deep, onAccent: contrast(accent, INK) >= 4.5 ? INK : contrast(accent, '#ffffff') >= 4.5 ? '#ffffff' : '#000000' }
}
export type PageColors = ReturnType<typeof pageColors>
