import { useEffect, useRef, useState } from 'react'
import { papers, type Paper } from '../../core/print/layout'

type Pdf = Awaited<ReturnType<typeof import('../../core/ingest/pdf').openPdf>>

/** One page, drawn when it comes near the screen and cleared when it leaves, so long reviewers stay light. */
function Sheet({ pdf, n, paper }: { pdf: Pdf; n: number; paper: Paper }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const target = canvas.current!
    let task: { cancel: () => void; promise: Promise<unknown> } | undefined
    let near = false
    const watch = new IntersectionObserver(
      ([entry]) => {
        const now = !!entry?.isIntersecting
        if (now === near) return
        near = now
        task?.cancel()
        if (!near) {
          target.width = target.height = 0
          return
        }
        void import('../../core/ingest/pdf')
          .then(async ({ drawPage }) => {
            const drawing = await drawPage(pdf, n, target, target.clientWidth)
            if (!near) return drawing.cancel()
            task = drawing
            await drawing.promise
            target.dataset.drawn = 'yes'
          })
          // Drawing stops when a newer version takes over.
          .catch(() => {})
      },
      { rootMargin: '600px' },
    )
    watch.observe(target)
    return () => {
      near = false
      watch.disconnect()
      task?.cancel()
      target.width = target.height = 0
    }
  }, [pdf, n])
  const [w, h] = papers[paper]
  return <canvas ref={canvas} role="img" aria-label={`Page ${n}`} style={{ aspectRatio: `${w} / ${h}` }} />
}

/** The real file, page by page, so what you see is what prints. */
export function Preview({ blob, paper }: { blob: Blob; paper: Paper }) {
  const [shown, setShown] = useState<{ blob: Blob; pdf: Pdf }>()
  useEffect(() => {
    let live = true
    let opened: Pdf | undefined
    void import('../../core/ingest/pdf')
      .then(({ openPdf }) => openPdf(blob))
      .then((next) => {
        if (!live) return void next.loadingTask.destroy()
        opened = next
        setShown({ blob, pdf: next })
      })
      .catch(() => {})
    return () => {
      live = false
      void opened?.loadingTask.destroy()
    }
  }, [blob])
  if (!shown) return null
  const { pdf } = shown
  return (
    <div className="sheets" role="group" aria-label="Pages" tabIndex={0} aria-busy={shown.blob !== blob}>
      {Array.from({ length: pdf.numPages }, (_, i) => (
        <Sheet key={`${pdf.fingerprints[0]} ${i}`} pdf={pdf} n={i + 1} paper={paper} />
      ))}
    </div>
  )
}
