import { onGpu } from '../ai/gpu'
import { models } from '../ai/models'
import type { Session } from '../ai/session'
import { chooseSubject, writeOverview, writeTopic } from '../core/generate/model'
import { findTopics, writeWithRules } from '../core/generate/rules'
import { listCategories } from '../data/categories'
import { getDocument, listParts, placeAutomatically, updateDocument } from '../data/documents'
import { listNotes, saveDraft } from '../data/study'
import { aiAuto, aiModel, autoSort } from './prefs'
import { store } from './store'
import { toast } from './toast'

type Job = { id: string; done: string[] }
type Writing = { id: string; step: 'loading' | 'writing'; done: number; total: number }

const QUEUE = 'claynotes-writing'
const BUSY = 'claynotes-ai-busy'
const readQueue = (): Job[] => {
  try {
    return JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as Job[]
  } catch {
    return []
  }
}

/** Files waiting for the model, saved so the work carries on after the app was closed. */
export const queue = store<Job[]>(readQueue())
const setQueue = (jobs: Job[]) => {
  queue.set(jobs)
  localStorage.setItem(QUEUE, JSON.stringify(jobs))
}
export const writing = store<Writing | null>(null)
export const aiProblem = store('')

let stopper: AbortController | null = null

/** The mark stays behind only if the page dies while the model is running. */
const mark = () => (stopper && !document.hidden ? localStorage.setItem(BUSY, aiModel.get()) : localStorage.removeItem(BUSY))
document.addEventListener('visibilitychange', mark)
addEventListener('pagehide', () => localStorage.removeItem(BUSY))

/** Rewrites one file topic by topic, so each part can be studied as soon as it is done. */
async function write(job: Job, session: Session) {
  const doc = await getDocument(job.id)
  if (!doc || doc.status !== 'ready') return
  const parts = await listParts(job.id)
  const rules = writeWithRules(parts)
  const topics = findTopics(parts)
  for (const [i, topic] of topics.entries()) {
    if (job.done.includes(topic.name)) continue
    const draft = await writeTopic(session.ask, topic, rules, (n, of) => writing.set({ id: job.id, step: 'writing', done: i + n / of, total: topics.length }))
    if (!(await getDocument(job.id))) return
    await saveDraft(job.id, draft, 'ai', topic.name)
    job = { ...job, done: [...job.done, topic.name] }
    setQueue(queue.get().map((j) => (j.id === job.id ? job : j)))
  }
  const overview = await writeOverview(session.ask, await listNotes(job.id))
  await updateDocument(job.id, { engine: 'ai', ...(overview && { overview }) })
  if (!doc.categoryId && doc.placedBy === 'auto' && autoSort.get()) {
    const subjects = await listCategories()
    const name = subjects.length ? await chooseSubject(session.ask, `${doc.name}. ${overview}`, subjects.map((s) => s.name)) : ''
    const now = await getDocument(job.id)
    const match = subjects.find((s) => s.name === name)
    if (match && now && !now.categoryId && now.placedBy === 'auto') await placeAutomatically(job.id, match.id, '')
  }
  toast(`Better notes are ready for ${doc.name}`)
}

const run = () => onGpu(work)

async function work() {
  if (!queue.get().length || !aiModel.get()) return
  const control = (stopper = new AbortController())
  let session: Session | undefined
  let awake: { release(): Promise<void> } | undefined
  aiProblem.set('')
  writing.set({ id: queue.get()[0]!.id, step: 'loading', done: 0, total: 0 })
  mark()
  try {
    awake = await navigator.wakeLock?.request('screen').catch(() => undefined)
    const { isDownloaded, openModel } = await import('../ai/session')
    // Never downloads by surprise: that only happens from the button in Settings.
    if (!(await isDownloaded(aiModel.get()))) {
      aiModel.set('')
      throw new Error('missing')
    }
    session = await openModel(aiModel.get(), () => undefined, control.signal)
    while (queue.get().length) {
      const job = queue.get()[0]!
      writing.set({ id: job.id, step: 'writing', done: 0, total: 1 })
      await write(job, session)
      setQueue(queue.get().filter((j) => j.id !== job.id))
    }
  } catch (e) {
    if (!control.signal.aborted) {
      console.error(e)
      aiProblem.set(e instanceof Error && e.message === 'missing' ? 'The AI model is no longer on this device. Download it again in Settings.' : 'The AI stopped before it finished. Your notes are still here, and what it had written is saved.')
      setQueue([])
    }
  } finally {
    session?.close()
    void awake?.release()
    stopper = null
    writing.set(null)
    localStorage.removeItem(BUSY)
  }
}

export function improve(id: string) {
  if (!queue.get().some((j) => j.id === id)) setQueue([...queue.get(), { id, done: [] }])
  void run()
}

/** Called when a new file has been read. */
export const improveNew = (id: string) => void (aiModel.get() && aiAuto.get() && improve(id))

/** Stops this file and goes on with any others. */
export function stopWriting(id: string) {
  const active = writing.get()?.id === id
  setQueue(queue.get().filter((j) => j.id !== id))
  if (!active) return
  stopper?.abort()
  void run()
}

/** Picks up unfinished work, unless the model is what closed the app last time. */
export function startWriting() {
  const crashed = localStorage.getItem(BUSY)
  localStorage.removeItem(BUSY)
  if (crashed) {
    setQueue([])
    const i = models.findIndex((m) => m.id === crashed)
    const smaller = models[i + 1]
    aiProblem.set(`The ${models[i]?.name.toLowerCase() ?? ''} AI model needed more memory than this device had, so the app restarted. Nothing was lost.${smaller ? ` Try the ${smaller.name.toLowerCase()} model in Settings.` : ''}`)
    return
  }
  void run()
}
