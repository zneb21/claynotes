import { useLiveQuery } from 'dexie-react-hooks'
import { adding } from '../../app/adding'
import { listCategories } from '../../data/categories'
import { listDocuments } from '../../data/documents'
import { listCards, listDue } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Stage } from '../../ui/Stage'
import { Icon } from '../../ui/Icon'
import { plural } from '../library/labels'
import { ScopePicker } from '../library/ScopePicker'

/** Choose what to review: everything due, one subject or one file. */
export function PickReview() {
  const data = useLiveQuery(async () => {
    const [subjects, files, cards, due] = await Promise.all([listCategories(), listDocuments(), listCards(), listDue()])
    const tally = new Map<string, { total: number; due: number }>()
    const late = new Set(due.map((c) => c.id))
    for (const c of cards)
      for (const scope of ['', `subject:${c.categoryId}`, ...(c.documentId ? [`file:${c.documentId}`] : [])]) {
        const t = tally.get(scope) ?? { total: 0, due: 0 }
        tally.set(scope, { total: t.total + 1, due: t.due + (late.has(c.id) ? 1 : 0) })
      }
    return { subjects, files, tally }
  })
  if (!data) return <section className="page" role="status" aria-label="Loading cards" />
  const count = (scope: string) => data.tally.get(scope) ?? { total: 0, due: 0 }
  if (!count('').total)
    return (
      <Empty pose="read" title="No cards yet" text="Add a file and its flashcards are made for you.">
        <button className="go" onClick={() => adding.set({ to: '' })}>
          Add files
        </button>
      </Empty>
    )
  const { due } = count('')
  return (
    <section className="page">
      <a className="back" href="#/today">
        <Icon name="back" />
        Today
      </a>
      <Stage
        pose="read"
        tone="sage"
        title="What do you want to review?"
        text={due ? `${plural(due, 'card')} ready now. Mixing subjects helps you tell them apart.` : 'Nothing is due, but you can always go over a subject again.'}
      >
        <a className="txt" href="#/print">
          Print a reviewer
        </a>
      </Stage>
      <div className="panel">
        <ScopePicker {...data} count={count} unit="card" open={(scope) => `cards/${scope || (due ? 'due' : 'all')}`} />
      </div>
    </section>
  )
}
