import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { adding } from '../../app/adding'
import { listCategories } from '../../data/categories'
import { listDocuments } from '../../data/documents'
import { listDue } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Head, Stage } from '../../ui/Stage'
import { plural } from './labels'
import { FileList } from './FileList'
import { SubjectDialog } from './SubjectDialog'
import { GridLoading, SubjectGrid } from './SubjectGrid'

export function Library() {
  const subjects = useLiveQuery(listCategories)
  const files = useLiveQuery(listDocuments)
  const due = useLiveQuery(() => listDue())
  const [moving, setMoving] = useState(false)
  const [naming, setNaming] = useState(false)
  const dialog = naming && <SubjectDialog close={() => setNaming(false)} />
  const unsorted = files?.filter((f) => !f.categoryId) ?? []
  if (subjects?.length === 0 && files?.length === 0)
    return (
      <>
        <Empty pose="read" title="Your library is empty" text="Add your class files and Claynotes sorts them, or make the subjects yourself first.">
          <div className="pair">
            <button className="go" onClick={() => adding.set({ to: '' })}>
              Add files
            </button>
            <button className="txt" onClick={() => setNaming(true)}>
              New subject
            </button>
          </div>
        </Empty>
        {dialog}
      </>
    )
  return (
    <section className="page">
      <Stage pose="peek" tone="sage" title="Library" text={subjects && files ? `${plural(files.length, 'file')} in ${plural(subjects.length, 'subject')}` : ''}>
        <button className="go" onClick={() => adding.set({ to: '' })}>
          Add files
        </button>
        {!!files?.length && (
          <a className="txt" href="#/print">
            Print a reviewer
          </a>
        )}
        <a className="txt" href="#/search">
          <Icon name="search" />
          Search
        </a>
        {subjects && subjects.length > 1 && (
          <button className="txt" aria-pressed={moving} onClick={() => setMoving(!moving)}>
            {moving ? 'Done' : 'Change order'}
          </button>
        )}
      </Stage>
      {subjects && files ? <SubjectGrid subjects={subjects} files={files} due={due ?? []} moving={moving && subjects.length > 1} add={() => setNaming(true)} /> : <GridLoading />}
      {unsorted.length > 0 && (
        <div className="panel">
          <Head icon="folder-simple" title="Unsorted" />
          <FileList files={unsorted} />
        </div>
      )}
      {dialog}
    </section>
  )
}
