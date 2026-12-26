import { useState } from 'react'
import { Dialog } from './Dialog'

type Field = { name: string; label: string; value: string; rows?: number }
type Props = { title: string; fields: Field[]; close: () => void; save: (values: Record<string, string>) => unknown; saveLabel?: string; remove?: { label: string; run: () => unknown } }

/** A form of required text fields. */
export function EditDialog({ title, fields, close, save, saveLabel = 'Save', remove }: Props) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value])))
  const [failed, setFailed] = useState(false)
  // Closes only once the change is stored, so a closed dialog always means it was kept.
  const finish = async (change: () => unknown) => {
    try {
      await change()
      close()
    } catch {
      setFailed(true)
    }
  }
  return (
    <Dialog title={title} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void finish(() => save(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]))))
        }}
      >
        {fields.map((f, i) => (
          <label key={f.name} className="field">
            {f.label}
            <textarea autoFocus={i === 0} rows={f.rows ?? 3} value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
          </label>
        ))}
        {failed && (
          <p role="alert" className="error">
            This could not be saved. This device may be out of space.
          </p>
        )}
        <div className="actions">
          {remove && (
            <button
              type="button"
              className="txt"
              onClick={() => void finish(remove.run)}
            >
              {remove.label}
            </button>
          )}
          <button type="button" className="go alt" onClick={close}>
            Cancel
          </button>
          <button className="go" disabled={Object.values(values).some((v) => !v.trim())}>
            {saveLabel}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
