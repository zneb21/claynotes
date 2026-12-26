import { useState } from 'react'
import { addCategory, deleteCategory, MAX_NAME, restoreCategory, updateCategory } from '../../data/categories'
import { colors, pictures, type Category, type Color, type Picture } from '../../data/db'
import { toast } from '../../app/toast'
import { SubjectArt } from '../../ui/Art'
import { Dialog } from '../../ui/Dialog'

const colorNames: Record<Color, string> = { sky: 'Blue', pink: 'Pink', sage: 'Green', sand: 'Yellow' }
const pictureNames: Record<Picture, string> = { plant: 'Plant', coins: 'Coins', computer: 'Computer', papers: 'Papers' }

type Props = { subject?: Category; close: () => void; saved?: (id: string) => void; deleted?: () => void }

export function SubjectDialog({ subject, close, saved, deleted }: Props) {
  const [name, setName] = useState(subject?.name ?? '')
  const [color, setColor] = useState<Color>(subject?.color ?? 'sky')
  const [picture, setPicture] = useState<Picture>(subject?.picture ?? 'plant')
  const [error, setError] = useState('')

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

  async function remove(s: Category) {
    await deleteCategory(s.id)
    close()
    deleted?.()
    toast(`Deleted ${s.name}`, () => restoreCategory(s.id))
  }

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
        <div className="actions">
          {subject && (
            <button type="button" className="txt" onClick={() => void remove(subject)}>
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
