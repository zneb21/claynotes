import { useEffect, useState } from 'react'
import { applyUpdate, useOffline, useUpdateReady } from '../../app/offline'
import { setTheme, themes, useTheme, type Theme } from '../../app/theme'
import clay from '../../ui/art/theme-clay.webp'
import handmade from '../../ui/art/theme-handmade.webp'

const previews: Record<Theme, string> = { clay, handmade }
const size = (bytes: number) => (bytes < 1e6 ? 'under 1 MB' : bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`)

export function Settings() {
  const theme = useTheme()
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
      <header className="top">
        <h1>Settings</h1>
      </header>
      <div className="panel">
        <h2 id="theme">Theme</h2>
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
      <div className="panel">
        <h2>Offline and storage</h2>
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
        <p className="hint">Your data lives only on this device. Deleting the app deletes it too.</p>
        {updateReady && (
          <button className="go" onClick={applyUpdate}>
            Update Claynotes
          </button>
        )}
      </div>
      <div className="panel">
        <h2>Device test</h2>
        <p className="lead">Checks which offline AI this device can run.</p>
        <a className="txt" href="device-test.html">
          Open the device test
        </a>
      </div>
    </section>
  )
}
