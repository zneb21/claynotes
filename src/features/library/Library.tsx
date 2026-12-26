import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { listCategories } from '../../data/categories'
import { Empty } from '../../ui/Empty'
import { GridLoading, SubjectGrid } from './SubjectGrid'

export function Library({ add }: { add: () => void }) {
  const subjects = useLiveQuery(listCategories)
  const [moving, setMoving] = useState(false)
  if (subjects?.length === 0)
    return (
      <Empty title="Your library is empty" text="Make a subject for each class. Your files, notes and quizzes will live inside it.">
        <button className="go" onClick={add}>
          New subject
        </button>
      </Empty>
    )
  return (
    <section className="page">
      <header className="top">
        <h1>Library</h1>
        {subjects && subjects.length > 1 && (
          <button className="txt" aria-pressed={moving} onClick={() => setMoving(!moving)}>
            {moving ? 'Done' : 'Change order'}
          </button>
        )}
        <button className="go" onClick={add}>
          New subject
        </button>
      </header>
      {subjects ? <SubjectGrid subjects={subjects} moving={moving && subjects.length > 1} /> : <GridLoading />}
    </section>
  )
}
