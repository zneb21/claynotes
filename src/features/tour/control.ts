import { adding } from '../../app/adding'
import { quizScope, setRun, getRun, type Run } from '../../app/quizStart'
import { go } from '../../app/route'
import { addSample } from '../../app/sample'
import { store } from '../../app/store'
import { toast } from '../../app/toast'
import { deleteDocuments, listDocuments, removeCategory } from '../../data/documents'
import { forgetAttempts } from '../../data/study'
import { HELLO, LATER, stepAt, steps, type Place } from './steps'

type Tour = Place & {
  /** The step on screen. One past the last step is the goodbye, and below zero is the hello before the tour. */
  at: number
  /** Sample files added by the tour. Only these are ever taken away again. */
  added: string[]
  startedAt: number
  /** A quiz you had open before. It is put back at the end. */
  before: Run | null
}

const KEY = 'claynotes-tour'
const read = (): Tour | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Tour | null
  } catch {
    return null
  }
}

/** Saved as you go, so a reload does not lose your place, and the quiz you had open can be put back. */
const saved = store<Tour | null>(read())
export const tour = {
  get: saved.get,
  use: saved.use,
  set(next: Tour | null) {
    saved.set(next)
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  },
}
export const isLast = (t: Tour) => t.at >= steps.length

const change = (next: Partial<Tour>) => {
  const now = tour.get()
  if (now) tour.set({ ...now, ...next })
}

const GREETED = 'claynotes-greeted'

export const wasGreeted = () => !!localStorage.getItem(GREETED)

/** A tour left open does not come back the next time the app is opened. The sample it added stays. */
export function dropOldTour() {
  if (tour.get()) endTour()
}

/** Says hello the first time someone comes in, and offers the tour. */
export function greet() {
  if (!tour.get() && !wasGreeted()) startTour(HELLO)
}

export function startTour(at = 0) {
  localStorage.setItem(GREETED, 'yes')
  tour.set({ at, subject: '', file: '', added: [], startedAt: Date.now(), before: getRun() })
  go('today')
}

/** Opens the screen a step belongs to, after a skip or when you wandered off. */
export function returnTo() {
  const now = tour.get()
  const step = now && stepAt(now.at)
  if (step && !step.on.test(location.hash)) go(step.path(now))
}

/** Puts the sample in place. Every step after the first few needs it. */
async function putSample() {
  const { id, made } = await addSample()
  adding.set(null)
  const files = (await listDocuments()).filter((d) => d.categoryId === id).map((d) => d.id)
  change({ subject: id, file: files[0] ?? '', ...(made && { added: files }) })
}

const SAMPLE = steps.findIndex((s) => s.next === 'Use the sample')
let moving = false

/** Moves on. `from` guards against two signals for the same step. */
export async function nextStep(from: number, skipped = false) {
  if (moving || tour.get()?.at !== from) return
  if (from === LATER) return endTour()
  // The hello already said what the first step says.
  if (from === HELLO) return change({ at: 1 })
  moving = true
  try {
    if (from === SAMPLE) await putSample()
    let to = from + 1
    // Without a finished quiz there is no score to show, so skipping it goes straight to Today.
    if (skipped && [steps[from], steps[to]].some((s) => s?.on.test('#/quiz/run'))) to = steps.findIndex((s) => s.on.test('#/today') && s.at?.startsWith('.hero'))
    change({ at: to })
    if (from === SAMPLE || skipped) returnTo()
  } catch {
    toast('The sample could not be added. Try again.')
  } finally {
    moving = false
  }
}

/** Ends early. If the sample is still there, the goodbye asks what to do with it. */
export function leaveTour() {
  const now = tour.get()
  adding.set(null)
  if (now?.at === HELLO) change({ at: LATER })
  else if (now?.added.length) change({ at: steps.length })
  else endTour()
}

function endTour() {
  const now = tour.get()
  if (now?.subject) {
    setRun(now.before)
    quizScope.set('')
  }
  tour.set(null)
}

export async function finishTour(remove: boolean) {
  const now = tour.get()
  endTour()
  go('today')
  if (!remove || !now?.added.length) return
  await forgetAttempts(now.added, now.startedAt)
  await deleteDocuments(now.added)
  // Anything you put in the subject yourself moves to Unsorted.
  await removeCategory(now.subject, { moveTo: '' })
  toast('The sample is gone')
}
