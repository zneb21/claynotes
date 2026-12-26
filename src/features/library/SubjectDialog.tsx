import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { saveFile } from '../../app/saveFile'
import { addCategory, listCategories, MAX_NAME, updateCategory } from '../../data/categories'
import { listDocuments, removeCategory } from '../../data/documents'
import { colors, pictures, type Category, type Color, type Picture } from '../../data/db'
import { toast } from '../../app/toast'
import { SubjectArt } from '../../ui/Art'
import { Dialog } from '../../ui/Dialog'
import { plural } from './labels'

const colorNames: Record<Color, string> = { sky: 'Blue', pink: 'Pink', sage: 'Green', sand: 'Yellow' }
const pictureNames: Record<Picture, string> = { plant: 'Plant', coins: 'Coins', computer: 'Computer', papers: 'Papers' }

type Props = { subject?: Category; close: () => void; saved?: (id: string) => void; deleted?: () => void }

export function SubjectDialog({ subject, close, saved, deleted }: Props) {
  const [name, setName] = useState(subject?.name ?? '')
  const [color, setColor] = useState<Color>(subject?.color ?? 'sky')
  const [picture, setPicture] = useState<Picture>(subject?.picture ?? 'plant')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [packing, setPacking] = useState(false)
  const files = useLiveQuery(async () => (await listDocuments()).filter((d) => d.categoryId === subject?.id).length, [subject?.id]) ?? 0

  async function save() {
    try {
      const draft = { name, color, picture }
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

  if (deleting && subject) return <DeleteDialog subject={subject} files={files} close={() => setDeleting(false)} remove={(choice) => void remove(subject, choice)} />

  return (
    <Dialog title={subject ? 'Edit subject' : 'New subject'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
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
        <fieldset>
          <legend>Colour</legend>
          <div className="swatches">
            {colors.map((c) => (
              <label key={c} className={`swatch ${c}`}>
                <input type="radio" name="color" checked={color === c} onChange={() => setColor(c)} />
                {colorNames[c]}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Picture</legend>
          <div className="swatches">
            {pictures.map((p) => (
              <label key={p} className={`swatch picture ${color}`}>
                <input type="radio" name="picture" checked={picture === p} onChange={() => setPicture(p)} />
                <SubjectArt picture={p} />
                {pictureNames[p]}
              </label>
            ))}
          </div>
        </fieldset>
        {subject && files > 0 && (
          <button type="button" className="txt" disabled={packing} onClick={() => void pack(subject)}>
            {packing ? 'Packing…' : 'Save as a study pack'}
          </button>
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
