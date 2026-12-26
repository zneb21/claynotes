import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { adding } from '../../app/adding'
import { go } from '../../app/route'
import { getCategory } from '../../data/categories'
import { listCards } from '../../data/study'
import { listDocuments } from '../../data/documents'
import { SubjectArt } from '../../ui/Art'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { CardList } from '../cards/CardList'
import { quizScope } from '../../app/quizStart'
import { Exams } from './Exams'
import { FileList } from './FileList'
import { SubjectDialog } from './SubjectDialog'

export function SubjectPage({ id }: { id: string }) {
  const subject = useLiveQuery(() => getCategory(id), [id])
  const files = useLiveQuery(async () => (await listDocuments()).filter((d) => d.categoryId === id), [id])
  const cards = useLiveQuery(() => listCards({ categoryId: id }), [id])
  const [editing, setEditing] = useState(false)
  if (subject === undefined) return <section className="page" role="status" aria-label="Loading subject" />
  if (!subject)
    return (
      <Empty title="Subject not found" text="It may have been deleted.">
        <a className="go" href="#/library">
          Open library
        </a>
      </Empty>
    )
  return (
    <section className="page">
      <a className="back" href="#/library">
        <Icon name="back" />
        Library
      </a>
      <header className={`banner ${subject.color}`}>
        <h1>{subject.name}</h1>
        <SubjectArt picture={subject.picture} />
        <button className="go alt" onClick={() => setEditing(true)}>
          Edit
        </button>
      </header>
      <div className="panel">
        <div className="panel-top">
          <h2>Files</h2>
          <button className="txt" onClick={() => adding.set({ to: id })}>
            Add files
          </button>
        </div>
        {files?.length === 0 && <p className="lead">No files yet. Anything you add here stays in {subject.name}.</p>}
        {!!files?.length && <FileList files={files} />}
      </div>
      {!!files?.length && (
        <div className="row">
          <button
            className="go"
            onClick={() => {
              quizScope.set(`subject:${id}`)
              go('quiz')
            }}
          >
            Quiz me on {subject.name}
          </button>
        </div>
      )}
      <Exams subjectId={id} />
      <div className="panel">
        <h2>Flashcards</h2>
        <CardList cards={cards} categoryId={id} study={`cards/subject:${id}`} />
      </div>
      {editing && <SubjectDialog subject={subject} close={() => setEditing(false)} deleted={() => go('library')} />}
    </section>
  )
}
