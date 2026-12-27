import { createWorker, OEM, PSM } from 'tesseract.js'
import { fromScan } from './scan'
import { pageFrom } from './sections'
import { ReadError, type Reading } from './types'

/** Opens the text recognition for English and Filipino. Everything it needs ships with the app. */
export async function openReader() {
  const base = new URL(`${import.meta.env.BASE_URL}ocr`, location.origin).href
  const worker = await createWorker(['eng', 'fil'], OEM.LSTM_ONLY, {
    workerPath: `${base}/worker.min.js`,
    corePath: `${base}/tesseract-core-simd-lstm.wasm.js`,
    langPath: base,
    workerBlobURL: false,
    cacheMethod: 'none',
  })
  return {
    read: async (image: HTMLCanvasElement) => {
      // First as a page with columns and pictures. A sparse one, such as a whiteboard, reads better as one block.
      for (const mode of [PSM.AUTO, PSM.SINGLE_BLOCK]) {
        await worker.setParameters({ tessedit_pageseg_mode: mode })
        const text = fromScan((await worker.recognize(image, {}, { text: true, blocks: true })).data)
        if (text.length > 40 || mode === PSM.SINGLE_BLOCK) return text
      }
      return ''
    },
    close: () => worker.terminate(),
  }
}

const LONGEST = 2600

/** Smaller than this, a picture on a slide is a logo or an icon. */
export const SMALLEST = 260

export async function readPicture(reader: Awaited<ReturnType<typeof openReader>>, blob: Blob, smallest = 0): Promise<string> {
  const image = await createImageBitmap(blob).catch(() => {
    throw new ReadError('This picture could not be opened here. Save it as JPG or PNG, then add it again.')
  })
  if (Math.min(image.width, image.height) < smallest && image.width * image.height < 200_000) {
    image.close()
    return ''
  }
  const scale = Math.min(1, LONGEST / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  try {
    return await reader.read(canvas)
  } finally {
    canvas.width = canvas.height = 0
  }
}

export async function readImage(blob: Blob): Promise<Reading> {
  const reader = await openReader()
  try {
    return { unit: 'page', parts: [pageFrom(await readPicture(reader, blob))] }
  } finally {
    await reader.close()
  }
}
