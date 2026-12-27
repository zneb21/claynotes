import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { keyPoints, readable } from '../../core/keyPoints'
import type { Doc } from '../../data/db'
import { getOriginal, listParts } from '../../data/documents'
import { Icon } from '../../ui/Icon'
import { Marked } from '../../ui/Marked'
import { Points } from '../../ui/Points'
import { PictureCards } from '../cards/PictureCards'
import { clock, unitName } from './labels'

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
        const original = await getOriginal(file.id)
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
      const original = await getOriginal(file.id)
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

/** The original file as a link the page can show. `undefined` while loading, empty when it was removed. */
function useOriginal(id: string) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let made = ''
    let stop = false
    void getOriginal(id).then((original) => {
      if (stop) return
      made = original ? URL.createObjectURL(original.blob) : ''
      setUrl(made)
    })
    return () => {
      stop = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [id])
  return url
}

function Player({ file, seconds }: { file: Doc; seconds: number }) {
  const url = useOriginal(file.id)
  const media = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (media.current) media.current.currentTime = seconds
  }, [seconds, url])
  if (url === undefined) return null
  if (!url) return <p className="hint">The recording is not on this device, but its transcript is.</p>
  const Media = file.kind === 'audio' ? 'audio' : 'video'
  return <Media ref={media} src={url} controls playsInline preload="metadata" aria-label={`Recording of ${file.name}`} />
}

function Picture({ file }: { file: Doc }) {
  const url = useOriginal(file.id)
  return url ? <img src={url} alt={`${file.name}. Choose Text to read it.`} /> : null
}

/** The page or picture on screen, small enough to keep with its cards. Empty while it is still loading. */
function capture(root: HTMLElement) {
  const shown = root.querySelector<HTMLCanvasElement | HTMLImageElement>('.sheet-page canvas, .sheet-page img')
  const [w, h] = shown instanceof HTMLCanvasElement ? [shown.width, shown.height] : [shown?.naturalWidth ?? 0, shown?.naturalHeight ?? 0]
  if (!shown || !w || !h) return ''
  const k = Math.min(1, 1400 / Math.max(w, h))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) })
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(shown, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.88)
}

/** The words of one part: the key points first, and everything else on request. */
function Words({ text, full, setFull }: { text: string; full: boolean; setFull: (full: boolean) => void }) {
  const points = keyPoints(text)
  const { list, pieces } = readable(text)
  const terms = points.map((p) => p.term).filter(Boolean)
  const short = points.length > 0 && !full
  return (
    <>
      {points.length > 0 && (
        <div className="seg view-seg" role="group" aria-label="How much to read">
          <button aria-pressed={!full} onClick={() => setFull(false)}>
            Key points
          </button>
          <button aria-pressed={full} onClick={() => setFull(true)}>
            Full text
          </button>
        </div>
      )}
      {short ? (
        <Points points={points} />
      ) : list ? (
        <Points points={pieces.map((p) => ({ term: '', text: p.replace('# ', '') }))} />
      ) : (
        pieces.map((piece, i) =>
          piece.startsWith('# ') ? (
            <h3 key={i}>{piece.slice(2)}</h3>
          ) : (
            <p key={i}>
              <Marked text={piece} terms={terms} />
            </p>
          ),
        )
      )}
    </>
  )
}

type Props = { file: Doc; n: number; open: (n: number) => void; full: boolean; setFull: (full: boolean) => void }

/** The original, one page, slide or section at a time. */
export function Source({ file, n, open, full, setFull }: Props) {
  const parts = useLiveQuery(() => listParts(file.id), [file.id])
  const [asText, setAsText] = useState(file.kind !== 'pdf' && file.kind !== 'image')
  const [noPages, setNoPages] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const [picture, setPicture] = useState('')
  const part = parts?.[n - 1]
  const text = asText || noPages
  const recording = file.kind === 'audio' || file.kind === 'video'
  return (
    <div className="panel source" ref={root}>
      <div className="pager">
        <button className="round" disabled={n <= 1} aria-label="Previous" onClick={() => open(n - 1)}>
          <Icon name="back" />
        </button>
        <span role="status">
          {recording && part ? `${clock(part.seconds)}, part ${n}` : unitName(file.unit, n)} of {file.partCount}
        </span>
        <button className="round later" disabled={n >= file.partCount} aria-label="Next" onClick={() => open(n + 1)}>
          <Icon name="back" />
        </button>
        {(file.kind === 'pdf' || file.kind === 'image') && !noPages && (
          <button className="txt" aria-pressed={asText} onClick={() => setAsText(!asText)}>
            {asText ? 'Show page' : 'Text'}
          </button>
        )}
      </div>
      {!text && (
        <button className="txt make-cards" onClick={() => setPicture(capture(root.current!))}>
          Make picture cards from this {file.kind === 'pdf' ? 'page' : 'picture'}
        </button>
      )}
      {picture && <PictureCards documentId={file.id} categoryId={file.categoryId} picture={picture} name={file.partCount > 1 ? `${file.name}, page ${n}` : file.name} close={() => setPicture('')} />}
      {recording && <Player file={file} seconds={part?.seconds ?? 0} />}
      {text ? (
        <article className="paper">
          {part?.title && <h2>{part.title}</h2>}
          {part?.text && <Words text={part.text} full={full} setFull={setFull} />}
          {part && !part.text && !part.title && <p className="hint">No text here.</p>}
          {file.kind === 'pptx' && <Pictures file={file} n={n} />}
        </article>
      ) : (
        <div className="sheet-page">
          {file.kind === 'image' ? <Picture file={file} /> : <PdfPage file={file} n={n} failed={() => setNoPages(true)} />}
        </div>
      )}
    </div>
  )
}
