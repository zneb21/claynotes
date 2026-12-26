import { useEffect, useRef, useState } from 'react'
import { downloadListener, hasListener, removeListener } from '../../ai/listener'
import { canRunModels, WHISPER_BYTES } from '../../ai/models'
import { retryRecordings } from '../../app/intake'
import { speechLanguage } from '../../app/prefs'
import { Head } from '../../ui/Stage'
import { Icon } from '../../ui/Icon'

const languages = { en: 'English', tl: 'Filipino', es: 'Spanish', zh: 'Chinese', ja: 'Japanese', ko: 'Korean' }

export function Listening() {
  const language = speechLanguage.use()
  const [able, setAble] = useState<boolean>()
  const [here, setHere] = useState<boolean>()
  const [done, setDone] = useState<number>()
  const [error, setError] = useState('')
  const stop = useRef<AbortController>(null)

  useEffect(() => {
    void canRunModels().then(setAble)
    void hasListener().then(setHere)
    return () => stop.current?.abort()
  }, [])

  async function download() {
    const control = (stop.current = new AbortController())
    setError('')
    setDone(0)
    try {
      await downloadListener(setDone, control.signal)
      setHere(true)
      void retryRecordings()
    } catch {
      if (!control.signal.aborted) setError(navigator.onLine ? 'The download stopped. Try again.' : 'You are offline. Connect to the internet for this one download.')
    } finally {
      setDone(undefined)
    }
  }

  return (
    <div className="panel">
      <Head icon="microphone" title="Recordings" />
      <p className="lead">Turns lectures on audio or video into text you can search and study. It works offline after one download.</p>
      {able === false ? (
        <p className="hint">This browser cannot run the listening model.</p>
      ) : (
        <ul className="models">
          <li>
            <span>
              <b>Listening model, {(WHISPER_BYTES / 1e9).toFixed(1)} GB</b>
              Best with one clear speaker.
            </span>
            {done !== undefined ? (
              <span className="getting">
                <progress max="1" value={done} aria-label="Downloading the listening model" />
                <span>{done < 1 ? `${Math.floor(done * 100)}%` : 'Starting it once…'}</span>
                <button className="txt" onClick={() => stop.current?.abort()}>
                  Stop
                </button>
              </span>
            ) : here ? (
              <span className="getting">
                <span className="okay">
                  <Icon name="check" />
                  Ready
                </span>
                <button className="txt" aria-label="Delete the listening model" onClick={() => void removeListener().then(() => setHere(false))}>
                  Delete
                </button>
              </span>
            ) : (
              <button className="go alt" disabled={!able || here === undefined} aria-label="Download the listening model" onClick={() => void download()}>
                Download
              </button>
            )}
          </li>
        </ul>
      )}
      <p role="status" className="error">
        {error}
      </p>
      <label className="field short">
        Language spoken
        <select value={language} onChange={(e) => speechLanguage.set(e.target.value)}>
          {Object.entries(languages).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
