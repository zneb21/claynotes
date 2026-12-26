import { useRef, useState } from 'react'
import { startIntake } from '../../app/intake'
import { lastBackup } from '../../app/prefs'
import { saveFile } from '../../app/saveFile'
import { Head } from '../../ui/Stage'
import { Icon } from '../../ui/Icon'
import { plural } from '../library/labels'

type State = { step: 'idle' | 'packing' | 'restoring' } | { step: 'ready'; blob: Blob } | { step: 'done' | 'failed'; text: string }
const today = () => new Date().toLocaleDateString('en-CA')

export function Backup() {
  const last = lastBackup.use()
  const [originals, setOriginals] = useState(true)
  const [state, setState] = useState<State>({ step: 'idle' })
  const input = useRef<HTMLInputElement>(null)
  const busy = state.step === 'packing' || state.step === 'restoring'
  const message = (e: unknown) => (e instanceof Error && !/quota/i.test(e.name) ? e.message : 'There is not enough space for this.')

  async function make() {
    setState({ step: 'packing' })
    try {
      const { exportBackup } = await import('../../data/backup')
      setState({ step: 'ready', blob: await exportBackup({ originals }) })
    } catch (e) {
      setState({ step: 'failed', text: message(e) })
    }
  }

  async function restore(file: File) {
    setState({ step: 'restoring' })
    try {
      const { importBackup } = await import('../../data/backup')
      const { added, updated } = await importBackup(file)
      startIntake()
      setState({ step: 'done', text: added + updated ? `Restored. ${plural(added, 'new item')} and ${plural(updated, 'updated item')}.` : 'Everything in this backup is already here.' })
    } catch (e) {
      setState({ step: 'failed', text: message(e) })
    }
  }

  return (
    <div className="panel">
      <Head icon="key" title="Backup" />
      <p className="lead">
        A backup is one file with your subjects, files and scores. Save it somewhere else, or open it on another device to bring everything over.
      </p>
      <label className="switch">
        <input type="checkbox" role="switch" checked={originals} onChange={(e) => setOriginals(e.target.checked)} />
        Include the original files
      </label>
      <p className="hint">Recordings are left out because of their size. {last ? `Last backup: ${new Date(last).toLocaleDateString(undefined, { dateStyle: 'long' })}.` : 'You have not made a backup yet.'}</p>
      <div className="row">
        {state.step === 'ready' ? (
          <button
            className="go"
            onClick={() =>
              void saveFile(state.blob, `claynotes-${today()}.zip`).then((saved) => {
                if (!saved) return
                lastBackup.set(Date.now())
                setState({ step: 'done', text: 'Backup saved.' })
              })
            }
          >
            Save backup file
          </button>
        ) : (
          <button className="go" disabled={busy} onClick={() => void make()}>
            {state.step === 'packing' ? 'Packing…' : 'Back up everything'}
          </button>
        )}
        <button className="go alt" disabled={busy} onClick={() => input.current?.click()}>
          {state.step === 'restoring' ? 'Restoring…' : 'Restore a backup'}
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept=".zip,application/zip"
          aria-label="Backup file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void restore(file)
            e.target.value = ''
          }}
        />
      </div>
      <p role="status" className={state.step === 'failed' ? 'error' : 'okay'}>
        {state.step === 'done' && <Icon name="check" />}
        {(state.step === 'done' || state.step === 'failed') && state.text}
      </p>
    </div>
  )
}
