import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { addFiles } from '../../app/intake'
import { autoSort } from '../../app/prefs'
import { go } from '../../app/route'
import { toast } from '../../app/toast'
import { accepted } from '../../core/ingest/types'
import { listCategories } from '../../data/categories'
import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/Icon'
import { plural } from './labels'
import { SubjectDialog } from './SubjectDialog'

export function AddDialog({ to, close }: { to: string; close: () => void }) {
  const subjects = useLiveQuery(listCategories) ?? []
  const auto = autoSort.use()
  const [target, setTarget] = useState(to)
  const [view, setView] = useState<'files' | 'text' | 'subject'>('files')
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)

  async function add(files: File[]) {
    if (!files.length) return
    setBusy(true)
    const result = await addFiles(files, target)
    setBusy(false)
    setProblems(result.problems)
    if (result.added.length) {
      toast(`Added ${plural(result.added.length, 'file')}`)
      go(target ? `library/${target}` : 'library')
    }
    if (!result.problems.length) close()
  }

  if (view === 'subject') return <SubjectDialog close={close} saved={(id) => go(`library/${id}`)} />
  return (
    <Dialog title={view === 'text' ? 'Paste text' : 'Add to your library'} close={close}>
      <label className="field">
        Put it in
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">{auto ? 'Sort it for me' : 'Unsorted'}</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {auto && !target && <p className="hint">Goes to the subject that fits, or a new one is made for it. You can move it any time.</p>}
      {view === 'files' ? (
        <>
          <button
            type="button"
            className="drop"
            data-over={over || undefined}
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(true)
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(false)
              void add([...e.dataTransfer.files])
            }}
          >
            <Icon name="file" />
            <b>{busy ? 'Saving on this device…' : 'Choose files'}</b>
            <span>PDF, Word, PowerPoint or text. You can also drop them here.</span>
          </button>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept={accepted}
            aria-label="Files to add"
            onChange={(e) => {
              void add([...(e.target.files ?? [])])
              e.target.value = ''
            }}
          />
          {problems.length > 0 && (
            <ul className="problems" role="alert">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          <div className="actions">
            <button type="button" className="txt" onClick={() => setView('subject')}>
              New subject
            </button>
            <button type="button" className="txt" onClick={() => setView('text')}>
              Paste text
            </button>
            <button type="button" className="go alt" onClick={close}>
              {problems.length ? 'Close' : 'Cancel'}
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const name = title.trim() || text.trim().split('\n')[0]!.slice(0, 60)
            void add([new File([text], `${name}.txt`, { type: 'text/plain' })])
          }}
        >
          <label className="field">
            Title
            <input value={title} maxLength={80} autoComplete="off" placeholder="Optional" onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            Text
            <textarea autoFocus rows={8} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          {problems.map((p) => (
            <p key={p} className="error" role="alert">
              {p}
            </p>
          ))}
          <div className="actions">
            <button type="button" className="go alt" onClick={() => setView('files')}>
              Back
            </button>
            <button className="go" disabled={!text.trim() || busy}>
              Add text
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
