import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { saveFile } from '../../app/saveFile'
import { addCategory, listCategories, MAX_NAME, updateCategory } from '../../data/categories'
import { listDocuments, removeCategory } from '../../data/documents'
import { listCards } from '../../data/study'
import { toAnki } from '../../core/anki'
import type { Category } from '../../data/db'
import { toast } from '../../app/toast'
import { Dialog } from '../../ui/Dialog'
import { plural } from './labels'
import { ColorPicker, LookPreview, PicturePicker, type Look } from './LookPicker'

type Props = { subject?: Category; close: () => void; saved?: (id: string) => void; deleted?: () => void }

export function SubjectDialog({ subject, close, saved, deleted }: Props) {
  const [name, setName] = useState(subject?.name ?? '')
  const [look, setLook] = useState<Look>({ color: subject?.color ?? 'sky', picture: subject?.picture ?? 'plant', photo: subject?.photo })
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [packing, setPacking] = useState(false)
  const files = useLiveQuery(async () => (await listDocuments()).filter((d) => d.categoryId === subject?.id).length, [subject?.id]) ?? 0

  const cards = useLiveQuery(async () => (subject ? (await listCards({ categoryId: subject.id })).filter((c) => !c.pictureId).length : 0), [subject?.id]) ?? 0

  async function save() {
    try {
      const draft = { name, ...look }
      const id = subject ? await updateCategory(subject.id, draft) : await addCategory(draft)
      close()
      saved?.(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.')
    }
  }

  async function remove(s: Category, choice: string) {
    const undo = await removeCategory(s.id, choice === 'delete' ? 'delete' : { moveTo: choice })
    close()
    deleted?.()
    toast(`Deleted ${s.name}`, undo)
  }

  async function pack(s: Category) {
    setPacking(true)
    const { exportBackup } = await import('../../data/backup')
    await saveFile(await exportBackup({ originals: true, categoryId: s.id }), `claynotes-${s.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.zip`)
    setPacking(false)
  }

  async function anki(s: Category) {
    const all = await listCards({ categoryId: s.id })
    const left = all.filter((c) => c.pictureId).length
    const saved = await saveFile(new Blob([toAnki(all, s.name)], { type: 'text/plain' }), `anki-${s.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.txt`)
    if (saved) toast(left ? `Saved. ${plural(left, 'picture card')} left out, because Anki needs its own pictures.` : 'Saved. In Anki, choose File, then Import.')
  }

  if (deleting && subject) return <DeleteDialog subject={subject} files={files} close={() => setDeleting(false)} remove={(choice) => void remove(subject, choice)} />

  return (
    <Dialog title={subject ? 'Edit subject' : 'New subject'} close={close}>
      <form
        className="look"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <LookPreview look={look} name={name} />
        <label className="field">
          Name
          <input
            autoFocus
            value={name}
            maxLength={MAX_NAME}
            placeholder="Biology"
            autoComplete="off"
            aria-invalid={!!error}
            aria-describedby="subject-error"
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
          />
        </label>
        <p id="subject-error" className="error" role="alert">
          {error}
        </p>
        <ColorPicker look={look} change={setLook} />
        <PicturePicker look={look} change={setLook} />
        {subject && (files > 0 || cards > 0) && (
          <div className="row">
            <button type="button" className="txt" disabled={packing} onClick={() => void pack(subject)}>
              {packing ? 'Packing…' : 'Save as a study pack'}
            </button>
            {cards > 0 && (
              <button type="button" className="txt" onClick={() => void anki(subject)}>
                Save cards for Anki
              </button>
            )}
          </div>
        )}
        <div className="actions">
          {subject && (
            <button type="button" className="txt" onClick={() => (files ? setDeleting(true) : void remove(subject, ''))}>
              Delete subject
            </button>
          )}
          <button type="button" className="go alt" onClick={close}>
            Cancel
          </button>
          <button className="go">{subject ? 'Save' : 'Add subject'}</button>
        </div>
      </form>
    </Dialog>
  )
}

function DeleteDialog({ subject, files, close, remove }: { subject: Category; files: number; close: () => void; remove: (choice: string) => void }) {
  const others = (useLiveQuery(listCategories) ?? []).filter((c) => c.id !== subject.id)
  const [choice, setChoice] = useState('')
  return (
    <Dialog title={`Delete ${subject.name}?`} close={close}>
      <label className="field">
        What happens to its {plural(files, 'file')}?
        <select value={choice} onChange={(e) => setChoice(e.target.value)}>
          <option value="">Move to Unsorted</option>
          {others.map((c) => (
            <option key={c.id} value={c.id}>
              Move to {c.name}
            </option>
          ))}
          <option value="delete">Delete {files === 1 ? 'it' : 'them'} too</option>
        </select>
      </label>
      <div className="actions">
        <button className="go alt" onClick={close}>
          Cancel
        </button>
        <button className="go" onClick={() => remove(choice)}>
          Delete subject
        </button>
      </div>
    </Dialog>
  )
}
