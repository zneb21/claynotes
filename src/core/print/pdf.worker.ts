import type { Look, Subject } from './layout'
import { makePdf, type FontName } from './pdf'

export type PrintJob = { subjects: Subject[]; look: Look; art: boolean }
/** What only the page can give: fonts it has already loaded, and pictures it draws. */
export type Wish = { font: FontName } | { clay: [w: number, h: number, r: number, color: string] } | { art: ['otter' | 'cheer' | 'subject', number] }
export type Told = { ask: number; wish: Wish } | { done: { bytes: Uint8Array<ArrayBuffer>; pages: number } } | { error: string }
export type Reply = { answer: number; data?: Uint8Array | ArrayBuffer | null; error?: string }

const waiting = new Map<number, (reply: Reply) => void>()
let asked = 0
const tell = (message: Told, move: Transferable[] = []) => self.postMessage(message, { transfer: move })
const ask = <T>(wish: Wish) =>
  new Promise<T>((resolve, reject) => {
    const n = ++asked
    waiting.set(n, (reply) => (reply.error === undefined ? resolve(reply.data as T) : reject(new Error(reply.error))))
    tell({ ask: n, wish })
  })

self.onmessage = async ({ data }: MessageEvent<PrintJob | Reply>) => {
  if ('answer' in data) {
    waiting.get(data.answer)?.(data)
    waiting.delete(data.answer)
    return
  }
  try {
    const artist = { clay: (...clay: [number, number, number, string]) => ask<Uint8Array>({ clay }), art: (...art: ['otter' | 'cheer' | 'subject', number]) => ask<Uint8Array | null>({ art }) }
    const { bytes, pages } = await makePdf(data.subjects, data.look, (font) => ask<ArrayBuffer>({ font }), data.art ? artist : undefined)
    const own = bytes as Uint8Array<ArrayBuffer>
    tell({ done: { bytes: own, pages } }, [own.buffer])
  } catch (e) {
    tell({ error: e instanceof Error ? e.message : String(e) })
  }
}
