import { useEffect, useState, type CSSProperties } from 'react'
import { useDark, useTheme, type Theme } from '../app/theme'
import otterSlab from './otter/slab.webp'
import { atNight, isNamed, textOn } from './palette'

const slabs: Partial<Record<Theme, string>> = { otter: otterSlab }
const dyed = new Map<string, Promise<string>>()

/** Dyes the plain clay slab, so any colour keeps the same edges, dents and light. */
function dye(theme: Theme, hex: string) {
  const key = `${theme} ${hex}`
  const make = async () => {
    const img = new Image()
    img.src = slabs[theme]!
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const pen = canvas.getContext('2d')!
    pen.drawImage(img, 0, 0)
    pen.globalCompositeOperation = 'multiply'
    pen.fillStyle = hex
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.globalCompositeOperation = 'destination-in'
    pen.drawImage(img, 0, 0)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done))
    if (!blob) throw new Error('No picture was made')
    return URL.createObjectURL(blob)
  }
  if (!dyed.has(key)) dyed.set(key, make())
  return dyed.get(key)!
}

export type Surface = { className: string; style?: CSSProperties }

/** The class and style that paint a clay surface in any colour, in every theme. */
export function useSurface(chosen: string): Surface {
  const theme = useTheme()
  const custom = !isNamed(chosen)
  const color = useDark() && custom ? atNight(chosen) : chosen
  const [slab, setSlab] = useState<{ key: string; url: string }>()
  const key = `${theme} ${color}`
  useEffect(() => {
    if (!custom || !slabs[theme]) return
    let live = true
    // Waits for the colour picker to settle, so dragging does not make a slab for every shade.
    const timer = setTimeout(
      () =>
        void dye(theme, color).then(
          (url) => live && setSlab({ key, url }),
          () => undefined,
        ),
      dyed.has(key) ? 0 : 60,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [custom, theme, color, key])
  if (!custom) return { className: color }
  return {
    className: 'dyed',
    style: { '--c': color, '--on': textOn(color), ...(slab?.key === key && { '--slab': `url(${slab.url})` }) } as CSSProperties,
  }
}
