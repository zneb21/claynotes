import type { Category } from '../../data/db'
import { SHADOW } from '../../core/print/layout'
import type { Artist } from '../../core/print/pdf'
import { artUrl } from '../../ui/Art'
import { poseUrl } from '../../ui/Mascot'

/** Pixels for each point, which is about 250 dots an inch on paper. */
const SHARP = 3.5

async function finish(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done))
  // Safari keeps the memory of a canvas until its size is cleared.
  canvas.width = canvas.height = 0
  if (!blob) throw new Error('No picture was made')
  return new Uint8Array(await blob.arrayBuffer())
}

function sheet(w: number, h: number) {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) })
  return { canvas, pen: canvas.getContext('2d')! }
}

/** Moulded clay: a soft shadow under it, light on its upper edge and shade along the bottom. */
function clay(w: number, h: number, r: number, color: string) {
  const { canvas, pen } = sheet((w + SHADOW * 2) * SHARP, (h + SHADOW * 2) * SHARP)
  pen.scale(SHARP, SHARP)
  const shape = new Path2D()
  shape.roundRect(SHADOW, SHADOW, w, h, r)
  pen.save()
  Object.assign(pen, { shadowColor: '#3a2a2652', shadowBlur: 3 * SHARP, shadowOffsetY: 1.6 * SHARP, fillStyle: color })
  pen.fill(shape)
  pen.restore()
  pen.save()
  pen.clip(shape)
  // A frame outside the shape drops its shadow inward, which rounds the edge.
  const frame = new Path2D()
  frame.rect(-60, -60, w + 120, h + 120)
  frame.roundRect(SHADOW, SHADOW, w, h, r)
  const deep = Math.min(1, h / 40)
  for (const [shadowColor, dx, dy, blur] of [
    ['#2b1a1f59', -1.6, -3.4, 5],
    ['#ffffffb8', 1.4, 2.4, 3.4],
  ] as const) {
    Object.assign(pen, { shadowColor, shadowOffsetX: dx * deep * SHARP, shadowOffsetY: dy * deep * SHARP, shadowBlur: blur * deep * SHARP, fillStyle: '#000' })
    pen.fill(frame, 'evenodd')
  }
  pen.restore()
  return finish(canvas)
}

async function picture(url: string, most: number, round: boolean) {
  const img = new Image()
  img.src = url
  await img.decode()
  const scale = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight))
  const [w, h] = [img.naturalWidth * scale, img.naturalHeight * scale]
  const { canvas, pen } = sheet(w, h)
  if (round) {
    pen.beginPath()
    pen.roundRect(0, 0, w, h, Math.min(w, h) * 0.22)
    pen.clip()
  }
  pen.drawImage(img, 0, 0, w, h)
  return finish(canvas)
}

const poses = { otter: 'read', cheer: 'cheer' } as const

/** Draws what a PDF cannot: clay, the otter and the picture of each subject. */
export const artist = (looks: Pick<Category, 'picture' | 'photo'>[]): Artist => ({
  clay,
  async art(name, n) {
    try {
      if (name !== 'subject') return await picture(poseUrl(poses[name])!, 420, false)
      const look = looks[n]!
      return await picture(artUrl(look, 'otter'), 300, !!look.photo?.startsWith('data:image/jpeg'))
    } catch {
      // A reviewer without its picture is still worth printing.
      return null
    }
  },
})
