import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { go } from '../../app/route'
import { getCategory } from '../../data/categories'
import { SubjectArt } from '../../ui/Art'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { SubjectDialog } from './SubjectDialog'

export function SubjectPage({ id }: { id: string }) {
  const subject = useLiveQuery(() => getCategory(id), [id])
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
        <h2>Files</h2>
        <p className="lead">No files yet. Adding PDFs, Word files and slides is the next part being built.</p>
      </div>
      {editing && <SubjectDialog subject={subject} close={() => setEditing(false)} deleted={() => go('library')} />}
    </section>
  )
}
