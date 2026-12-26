import { createWorker, OEM } from 'tesseract.js'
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
      const { data } = await worker.recognize(image)
      // Below this it is mostly guessing at drawings and smudges.
      return data.confidence < 40 ? '' : data.text.trim()
    },
    close: () => worker.terminate(),
  }
}

const LONGEST = 2600

export async function readImage(blob: Blob): Promise<Reading> {
  const image = await createImageBitmap(blob).catch(() => {
    throw new ReadError('This picture could not be opened here. Save it as JPG or PNG, then add it again.')
  })
  const scale = Math.min(1, LONGEST / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const reader = await openReader()
  try {
    return { unit: 'page', parts: [pageFrom(await reader.read(canvas))] }
  } finally {
    canvas.width = canvas.height = 0
    await reader.close()
  }
}
