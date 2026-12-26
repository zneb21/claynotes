import { useEffect, useState } from 'react'
import { applyUpdate, useOffline, useUpdateReady } from '../../app/offline'
import { autoSort } from '../../app/prefs'
import { setTheme, themes, useTheme, type Theme } from '../../app/theme'
import { Head, Stage } from '../../ui/Stage'
import { Ai } from './Ai'
import { Backup } from './Backup'
import { Listening } from './Listening'
import clay from '../../ui/art/theme-clay.webp'
import otter from '../../ui/otter/theme.webp'
import handmade from '../../ui/art/theme-handmade.webp'

const previews: Record<Theme, string> = { clay, handmade, otter }
const size = (bytes: number) => (bytes < 1e6 ? 'under 1 MB' : bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`)

export function Settings() {
  const theme = useTheme()
  const sorting = autoSort.use()
  const offline = useOffline()
  const updateReady = useUpdateReady()
  const [kept, setKept] = useState<boolean>()
  const [refused, setRefused] = useState(false)
  const [used, setUsed] = useState<number>()

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setKept)
    void navigator.storage?.estimate?.().then((e) => setUsed(e.usage))
  }, [])

  async function keep() {
    const ok = (await navigator.storage?.persist?.()) ?? false
    setKept(ok)
    setRefused(!ok)
  }

  return (
    <section className="page">
      <Stage pose="peek" tone="sky" title="Settings" text="Make Claynotes yours, and keep your work safe." />
      <div className="panel">
        <Head icon="palette" title="Theme" id="theme" />
        <div className="themes" role="radiogroup" aria-labelledby="theme">
          {(Object.keys(themes) as Theme[]).map((t) => (
            <label key={t}>
              <input type="radio" name="theme" checked={theme === t} onChange={() => setTheme(t)} />
              <img src={previews[t]} alt="" width="590" height="410" />
              {themes[t]}
            </label>
          ))}
        </div>
      </div>
      <div className="cols">
      <Ai />
      <Listening />
      <Backup />
      <div className="panel">
        <Head icon="backpack" title="Sorting" />
        <label className="switch">
          <input type="checkbox" role="switch" checked={sorting} onChange={(e) => autoSort.set(e.target.checked)} />
          Sort new files into subjects for me
        </label>
        <p className="hint">A new subject is made when none fits. Files you place yourself always stay where you put them.</p>
      </div>
      <div className="panel">
        <Head icon="cloud" title="Offline and storage" />
        <dl className="facts">
          <dt>Without internet</dt>
          <dd>{offline === 'ready' ? 'Ready' : offline === 'saving' ? 'Saving the app…' : 'This browser could not save the app'}</dd>
          <dt>Space used</dt>
          <dd>{used === undefined ? 'Not reported by this browser' : size(used)}</dd>
          <dt>Protected from cleanup</dt>
          <dd>
            {kept ? 'Yes' : 'No'}
            {kept === false && (
              <button className="txt" onClick={() => void keep()}>
                Protect my data
              </button>
            )}
          </dd>
        </dl>
        {refused && <p className="hint">The browser said no for now. Adding Claynotes to your Home Screen usually helps.</p>}
        <p className="hint">Your data lives only on this device. Deleting the app deletes it too. Files you delete are cleared for good after 30 days.</p>
        {updateReady && (
          <button className="go" onClick={applyUpdate}>
            Update Claynotes
          </button>
        )}
      </div>
      <div className="panel">
        <Head icon="heartbeat" title="Device test" />
        <p className="lead">Checks which offline AI this device can run.</p>
        <a className="txt" href="device-test.html">
          Open the device test
        </a>
      </div>
      </div>
    </section>
  )
}
