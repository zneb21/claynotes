import { useState } from 'react'
import { reading, retry } from '../../app/intake'
import { toast } from '../../app/toast'
import { subjectNamed } from '../../app/autoSubject'
import type { Doc } from '../../data/db'
import { moveDocuments } from '../../data/documents'
import { Icon } from '../../ui/Icon'
import { FileDialog, removeFiles } from './FileDialog'
import { Piece } from '../../ui/Mascot'
import { kindPieces, plural, summary } from './labels'
import { MoveDialog } from './MoveDialog'

export const DRAG_TYPE = 'application/x-claynotes-files'

async function acceptSuggestion(name: string, files: Doc[]) {
  const { id } = await subjectNamed(name)
  const undo = await moveDocuments(files.map((f) => f.id), id)
  toast(`Moved ${plural(files.length, 'file')} to ${name}`, undo)
}

function State({ file }: { file: Doc }) {
  const done = reading.use()[file.id]
  if (file.status === 'waiting') return <span>Waiting to be read</span>
  if (file.status === 'reading')
    return (
      <span className="busy">
        Reading{done ? ` ${Math.round(done * 100)}%` : ''}
        <progress value={done || undefined} aria-label={`Reading ${file.name}`} />
      </span>
    )
  if (file.status === 'failed') return <span className="bad">{file.error}</span>
  return (
    <span>
      {summary(file)}
      {file.categoryId && file.placedBy === 'auto' && ' · Sorted for you'}
    </span>
  )
}

export function FileList({ files }: { files: Doc[] }) {
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [open, setOpen] = useState<Doc>()
  const [moving, setMoving] = useState<Doc[]>()
  const chosen = files.filter((f) => picked.includes(f.id))
  const done = () => {
    setPicking(false)
    setPicked([])
  }
  const toggle = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]))

  return (
    <>
      <div className="tools">
        {picking ? (
          <>
            <b role="status">{chosen.length} selected</b>
            <button className="txt" onClick={() => setPicked(files.map((f) => f.id))}>
              Select all
            </button>
            <button className="txt" disabled={!chosen.length} onClick={() => setMoving(chosen)}>
              Move
            </button>
            <button
              className="txt"
              disabled={!chosen.length}
              onClick={() => {
                void removeFiles(chosen)
                done()
              }}
            >
              Delete
            </button>
            <button className="txt" onClick={done}>
              Done
            </button>
          </>
        ) : (
          files.length > 1 && (
            <button className="txt" onClick={() => setPicking(true)}>
              Select
            </button>
          )
        )}
      </div>
      <ul className="files">
        {files.map((f) => (
          <li
            key={f.id}
            draggable
            onDragStart={(e) => {
              const ids = picked.includes(f.id) ? picked : [f.id]
              e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(ids))
              e.dataTransfer.effectAllowed = 'move'
            }}
          >
            {picking && (
              <label className="pick">
                <input type="checkbox" checked={picked.includes(f.id)} onChange={() => toggle(f.id)} aria-label={`Select ${f.name}`} />
              </label>
            )}
            <a href={`#/file/${f.id}`} draggable={false}>
              <i className={`kind ${f.kind}`} aria-hidden="true">
                <Piece name={kindPieces[f.kind]} />
              </i>
              <span className="what">
                <b>{f.name}</b>
                <State file={f} />
              </span>
            </a>
            {!f.categoryId && f.suggestion && f.status === 'ready' && (
              <button className="chip" onClick={() => void acceptSuggestion(f.suggestion, files.filter((x) => !x.categoryId && x.suggestion === f.suggestion))}>
                Put in {f.suggestion}
              </button>
            )}
            {f.status === 'failed' && (
              <button className="txt" onClick={() => void retry(f.id)}>
                Try again
              </button>
            )}
            {!picking && f.status !== 'failed' && (
              <button className="txt" aria-label={`Move ${f.name}`} onClick={() => setMoving([f])}>
                Move
              </button>
            )}
            <button className="round" aria-label={`Options for ${f.name}`} onClick={() => setOpen(f)}>
              <Icon name="more" />
            </button>
          </li>
        ))}
      </ul>
      {open && <FileDialog file={open} close={() => setOpen(undefined)} />}
      {moving && <MoveDialog files={moving} close={() => setMoving(undefined)} moved={done} />}
    </>
  )
}
