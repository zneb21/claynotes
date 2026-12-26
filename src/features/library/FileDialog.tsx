import { useState } from 'react'
import { retry } from '../../app/intake'
import { saveFile } from '../../app/saveFile'
import { toast } from '../../app/toast'
import { db, type Doc } from '../../data/db'
import { deleteDocuments, updateDocument } from '../../data/documents'
import { Dialog } from '../../ui/Dialog'
import { MoveDialog } from './MoveDialog'

const endings = { pdf: '.pdf', docx: '.docx', pptx: '.pptx', text: '.txt', image: '', audio: '', video: '' }

export async function removeFiles(files: Doc[]) {
  const undo = await deleteDocuments(files.map((f) => f.id))
  toast(files.length === 1 ? `Deleted ${files[0]!.name}` : `Deleted ${files.length} files`, undo)
}

export function FileDialog({ file, close, removed }: { file: Doc; close: () => void; removed?: () => void }) {
  const [name, setName] = useState(file.name)
  const [moving, setMoving] = useState(false)
  if (moving) return <MoveDialog files={[file]} close={close} />

  async function download() {
    const original = await db.originals.get(file.id)
    if (original) await saveFile(original.blob, file.name + endings[file.kind])
    else toast('The original file is not on this device')
  }

  return (
    <Dialog title="File options" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) void updateDocument(file.id, { name: name.trim() })
          close()
        }}
      >
        <label className="field">
          Name
          <input value={name} maxLength={120} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="options">
          <button type="button" className="txt" onClick={() => setMoving(true)}>
            Move to another subject
          </button>
          <button type="button" className="txt" onClick={() => void download()}>
            Save a copy of the original
          </button>
          {file.status === 'failed' && (
            <button
              type="button"
              className="txt"
              onClick={() => {
                void retry(file.id)
                close()
              }}
            >
              Try reading it again
            </button>
          )}
        </div>
        <div className="actions">
          <button
            type="button"
            className="txt"
            onClick={() => {
              void removeFiles([file])
              close()
              removed?.()
            }}
          >
            Delete file
          </button>
          <button type="button" className="go alt" onClick={close}>
            Cancel
          </button>
          <button className="go" disabled={!name.trim()}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  )
}
