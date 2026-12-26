import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db, type Doc } from '../../data/db'
import { listParts } from '../../data/documents'
import { Icon } from '../../ui/Icon'
import { unitName } from './labels'

type Pdf = Awaited<ReturnType<typeof import('../../core/ingest/pdf').openPdf>>

function PdfPage({ file, n, failed }: { file: Doc; n: number; failed: () => void }) {
  const [pdf, setPdf] = useState<Pdf>()
  const canvas = useRef<HTMLCanvasElement>(null)
  // 0 while the page is hidden. It changes when the page is shown or the iPad is turned.
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width)))
    watch.observe(canvas.current!.parentElement!)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    let opened: Pdf | undefined
    let closed = false
    void (async () => {
      try {
        const original = await db.originals.get(file.id)
        if (!original) return failed()
        opened = await (await import('../../core/ingest/pdf')).openPdf(original.blob)
        if (closed) void opened.loadingTask.destroy()
        else setPdf(opened)
      } catch {
        if (!closed) failed()
      }
    })()
    return () => {
      closed = true
      void opened?.loadingTask.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a different file needs opening again
  }, [file.id])

  useEffect(() => {
    if (!pdf || !width) return
    let stop = false
    let task: { cancel(): void; promise: Promise<unknown> } | undefined
    void (async () => {
      const { drawPage } = await import('../../core/ingest/pdf')
      const target = canvas.current
      if (stop || !target) return
      task = await drawPage(pdf, n, target, width)
      if (stop) task.cancel()
      await task.promise.catch(() => undefined) // replaced by the next page
    })()
    return () => {
      stop = true
      task?.cancel()
    }
  }, [pdf, n, width])

  return <canvas ref={canvas} role="img" aria-label={`Page ${n} of ${file.name}. Choose Text to read it.`} />
}

function Pictures({ file, n }: { file: Doc; n: number }) {
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    let made: string[] = []
    let stop = false
    void (async () => {
      const original = await db.originals.get(file.id)
      if (!original) return
      const { office } = await import('../../core/ingest/read')
      const blobs = await office<Blob[]>('pictures', original.blob, n).catch(() => [])
      if (stop) return
      made = blobs.map((b) => URL.createObjectURL(b))
      setUrls(made)
    })()
    return () => {
      stop = true
      made.forEach((u) => URL.revokeObjectURL(u))
      setUrls([])
    }
  }, [file.id, n])
  return urls.map((u) => <img key={u} src={u} alt={`Picture from slide ${n}`} />)
}

/** The original, one page, slide or section at a time. */
export function Source({ file, n, open }: { file: Doc; n: number; open: (n: number) => void }) {
  const parts = useLiveQuery(() => listParts(file.id), [file.id])
  const [asText, setAsText] = useState(file.kind !== 'pdf')
  const [noPages, setNoPages] = useState(false)
  const part = parts?.[n - 1]
  const text = asText || noPages
  return (
    <div className="panel source">
      <div className="pager">
        <button className="round" disabled={n <= 1} aria-label="Previous" onClick={() => open(n - 1)}>
          <Icon name="back" />
        </button>
        <span role="status">
          {unitName(file.unit, n)} of {file.partCount}
        </span>
        <button className="round later" disabled={n >= file.partCount} aria-label="Next" onClick={() => open(n + 1)}>
          <Icon name="back" />
        </button>
        {file.kind === 'pdf' && !noPages && (
          <button className="txt" aria-pressed={asText} onClick={() => setAsText(!asText)}>
            {asText ? 'Show page' : 'Text'}
          </button>
        )}
      </div>
      {text ? (
        <article className="paper">
          {part?.title && <h2>{part.title}</h2>}
          {part?.text.split('\n').map((line, i) => <p key={i}>{line}</p>)}
          {part && !part.text && !part.title && <p className="hint">No text here.</p>}
          {file.kind === 'pptx' && <Pictures file={file} n={n} />}
        </article>
      ) : (
        <div className="sheet-page">
          <PdfPage file={file} n={n} failed={() => setNoPages(true)} />
        </div>
      )}
    </div>
  )
}
