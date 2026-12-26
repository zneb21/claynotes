import { readDocx, readPptx, slidePictures } from './office'
import { ReadError } from './types'

export type OfficeJob = { task: 'docx' | 'pptx' | 'pictures'; data: ArrayBuffer; n?: number }

self.onmessage = async ({ data: job }: MessageEvent<OfficeJob>) => {
  try {
    const result = job.task === 'docx' ? await readDocx(job.data) : job.task === 'pptx' ? await readPptx(job.data) : await slidePictures(job.data, job.n ?? 1)
    self.postMessage({ result })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e), friendly: e instanceof ReadError })
  }
}
