import { useEffect, useRef, useState } from 'react'
import { canRunModels, models, recommended, type Model } from '../../ai/models'
import { aiAuto, aiModel } from '../../app/prefs'
import { aiProblem, writing } from '../../app/writer'
import { Head } from '../../ui/Stage'
import { Icon } from '../../ui/Icon'

const size = (bytes: number) => `${(bytes / 1e9).toFixed(1)} GB`

export function Ai() {
  const current = aiModel.use()
  const auto = aiAuto.use()
  const busy = writing.use()
  const problem = aiProblem.use()
  const [able, setAble] = useState<boolean>()
  const [here, setHere] = useState<string[]>([])
  const [getting, setGetting] = useState<{ id: string; done: number }>()
  const [error, setError] = useState('')
  const stop = useRef<AbortController>(null)
  const best = recommended()

  useEffect(() => {
    let left = false
    void (async () => {
      const ok = await canRunModels()
      if (left) return
      setAble(ok)
      if (!ok) return
      const { isDownloaded } = await import('../../ai/session')
      const found = await Promise.all(models.map((m) => isDownloaded(m.id)))
      if (!left) setHere(models.filter((_, i) => found[i]).map((m) => m.id))
    })()
    return () => {
      left = true
      stop.current?.abort()
    }
  }, [])

  async function download(m: Model) {
    const control = (stop.current = new AbortController())
    setError('')
    setGetting({ id: m.id, done: 0 })
    try {
      const { quota = Infinity, usage = 0 } = (await navigator.storage?.estimate?.()) ?? {}
      if (quota - usage < m.bytes * 1.1) throw new Error('space')
      void navigator.storage?.persist?.().catch(() => undefined)
      const { openModel } = await import('../../ai/session')
      // Opening it once proves that this device can run it.
      const session = await openModel(m.id, (done) => setGetting({ id: m.id, done }), control.signal)
      session.close()
      setHere((now) => [...now, m.id])
      aiModel.set(m.id)
      aiProblem.set('')
    } catch (e) {
      if (!control.signal.aborted)
        setError(
          e instanceof Error && (e.message === 'space' || /quota/i.test(e.name + e.message))
            ? `There is not enough space. This model needs about ${size(m.bytes * 1.1)}.`
            : navigator.onLine
              ? 'The download stopped. Try again, and it carries on from where it was. If it keeps failing, try a smaller model.'
              : 'You are offline. Connect to the internet for this one download.',
        )
    } finally {
      setGetting(undefined)
    }
  }

  async function remove(m: Model) {
    const { removeModel } = await import('../../ai/session')
    await removeModel(m.id)
    const rest = here.filter((x) => x !== m.id)
    setHere(rest)
    if (current === m.id) aiModel.set(rest[0] ?? '')
  }

  return (
    <div className="panel" id="ai">
      <Head icon="robot" title="Offline AI" />
      <p className="lead">
        Claynotes already writes notes and quizzes without AI. A model writes clearer ones. Download it once and it works with no internet, and your files never leave this device.
      </p>
      {problem && (
        <p role="alert" className="error">
          {problem}
        </p>
      )}
      {able === false ? (
        <p className="hint">This browser cannot run AI models. You can still improve notes with any chatbot, from the notes page of a file.</p>
      ) : (
        <>
          <ul className="models">
            {models.map((m) => {
              const has = here.includes(m.id)
              const loading = getting?.id === m.id
              return (
                <li key={m.id}>
                  <span>
                    <b>
                      {m.name}, {size(m.bytes)}
                    </b>
                    {m.about}
                    {m === best && <em>Suggested for this device</em>}
                  </span>
                  {loading ? (
                    <span className="getting">
                      <progress max="1" value={getting.done} aria-label={`Downloading ${m.name}`} />
                      <span>{getting.done < 1 ? `${Math.floor(getting.done * 100)}%` : 'Starting it once…'}</span>
                      <button className="txt" onClick={() => stop.current?.abort()}>
                        Stop
                      </button>
                    </span>
                  ) : has ? (
                    <span className="getting">
                      {current === m.id ? (
                        <span className="okay">
                          <Icon name="check" />
                          In use
                        </span>
                      ) : (
                        <button className="txt" disabled={!!busy} onClick={() => aiModel.set(m.id)}>
                          Use this
                        </button>
                      )}
                      <button className="txt" disabled={!!busy} aria-label={`Delete the ${m.name} model`} onClick={() => void remove(m)}>
                        Delete
                      </button>
                    </span>
                  ) : (
                    <button className={m === best && !here.length ? 'go' : 'txt'} disabled={!able || !!getting || !!busy} aria-label={`Download the ${m.name} model`} onClick={() => void download(m)}>
                      Download
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <p role="status" className="error">
            {error}
          </p>
          {getting && <p className="hint">Keep Claynotes open until this finishes. Wi-Fi is best.</p>}
          {current && (
            <label className="switch">
              <input type="checkbox" role="switch" checked={auto} onChange={(e) => aiAuto.set(e.target.checked)} />
              Improve new files automatically
            </label>
          )}
        </>
      )}
    </div>
  )
}
