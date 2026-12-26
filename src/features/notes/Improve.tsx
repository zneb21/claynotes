import { useEffect, useState } from 'react'
import { canRunModels } from '../../ai/models'
import { aiModel } from '../../app/prefs'
import { toast } from '../../app/toast'
import { aiProblem, improve, queue, stopWriting, writing } from '../../app/writer'
import type { TopicParts } from '../../core/generate/model'
import type { Doc } from '../../data/db'
import { listParts, updateDocument } from '../../data/documents'
import { saveDraft } from '../../data/study'
import { Dialog } from '../../ui/Dialog'
import { plural } from '../library/labels'

/** What the model is doing with this file right now. */
export function WritingStatus({ file }: { file: Doc }) {
  const now = writing.use()
  const waiting = queue.use().some((j) => j.id === file.id)
  const problem = aiProblem.use()
  if (!waiting) return problem ? <p className="hint">{problem}</p> : null
  const mine = now?.id === file.id ? now : null
  return (
    <div className="writing" role="status">
      <span>
        {!mine ? 'Waiting for the AI' : mine.step === 'loading' ? 'Starting the AI' : `Writing better notes, topic ${Math.min(mine.total, Math.floor(mine.done) + 1)} of ${mine.total}`}
        <small>You can study while it works.</small>
      </span>
      {mine && <progress aria-label="Writing notes" {...(mine.step === 'writing' && { max: mine.total, value: mine.done })} />}
      <button className="txt" onClick={() => stopWriting(file.id)}>
        Stop
      </button>
    </div>
  )
}

function Paste({ file, close }: { file: Doc; close: () => void }) {
  const [batches, setBatches] = useState<TopicParts[][]>()
  const [at, setAt] = useState(0)
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState('')
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    void (async () => {
      const [{ findTopics }, { messages }] = await Promise.all([import('../../core/generate/rules'), import('../../core/generate/paste')])
      setBatches(messages(findTopics(await listParts(file.id))))
    })()
  }, [file.id])
  if (!batches) return null
  const batch = batches[at]!

  async function copy() {
    const { promptFor } = await import('../../core/generate/paste')
    const prompt = promptFor(batch)
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
    } catch {
      setManual(prompt)
    }
  }

  async function add() {
    try {
      const [{ readPasted }, { withRules }, { writeWithRules }] = await Promise.all([import('../../core/generate/paste'), import('../../core/generate/model'), import('../../core/generate/rules')])
      const got = readPasted(reply, batch)
      const rules = writeWithRules(await listParts(file.id))
      for (const t of got.topics) await saveDraft(file.id, withRules(t.topic, t.notes, t.questions, rules), 'pasted', t.topic)
      toast(`Added ${plural(got.notes, 'note')} and ${plural(got.questions, 'question')}.${got.dropped ? ` ${got.dropped} did not match the file and ${got.dropped === 1 ? 'was' : 'were'} left out.` : ''}`)
      if (at + 1 < batches!.length) {
        setAt(at + 1)
        setCopied(false)
        setManual('')
        setReply('')
        setError('')
      } else {
        await updateDocument(file.id, { engine: 'pasted' })
        close()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This reply could not be read.')
    }
  }

  return (
    <>
      {batches.length > 1 && (
        <p className="kick">
          Message {at + 1} of {batches.length}
        </p>
      )}
      <ol className="steps">
        <li>
          <p>Copy the prompt. It includes the text of this file, so only send it to a chatbot you trust with it.</p>
          <button className="go alt" onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy prompt'}
          </button>
          {manual && <textarea aria-label="Prompt to copy" readOnly rows={4} value={manual} onFocus={(e) => e.target.select()} />}
        </li>
        <li>
          <p>Send it to any chatbot, then copy its whole reply.</p>
        </li>
        <li>
          <label className="field">
            Paste the reply here
            <textarea rows={5} value={reply} onChange={(e) => setReply(e.target.value)} />
          </label>
        </li>
      </ol>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="go alt" onClick={close}>
          Cancel
        </button>
        <button className="go" disabled={!reply.trim()} onClick={() => void add()}>
          Add notes
        </button>
      </div>
    </>
  )
}

export function ImproveDialog({ file, close }: { file: Doc; close: () => void }) {
  const model = aiModel.use()
  const [able, setAble] = useState<boolean>()
  const [pasting, setPasting] = useState(false)
  useEffect(() => void canRunModels().then(setAble), [])
  return (
    <Dialog title={pasting ? 'Use a chatbot' : 'Improve these notes'} close={close}>
      {pasting ? (
        <Paste file={file} close={close} />
      ) : (
        <>
          <p className="lead">New notes and questions replace the current ones. Anything you edited stays, and so do your scores.</p>
          <ul className="ways">
            <li>
              <span>
                <b>On this device</b>
                {model ? 'Private and works offline. It can take a few minutes.' : able === false ? 'This browser cannot run AI models.' : 'Private and works offline, after one download.'}
              </span>
              {model ? (
                <button
                  className="go"
                  onClick={() => {
                    improve(file.id)
                    close()
                  }}
                >
                  Start
                </button>
              ) : (
                able !== false && (
                  <a className="go" href="#/settings">
                    Set up
                  </a>
                )
              )}
            </li>
            <li>
              <span>
                <b>With a chatbot</b>
                Copy a prompt into any chatbot and paste the reply back. Best for hard material.
              </span>
              <button className="go alt" onClick={() => setPasting(true)}>
                Use
              </button>
            </li>
          </ul>
          <div className="actions">
            <button className="txt" onClick={close}>
              Cancel
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
