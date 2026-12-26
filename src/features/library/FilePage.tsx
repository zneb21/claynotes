import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { retry } from '../../app/intake'
import { go } from '../../app/route'
import { getCategory } from '../../data/categories'
import { getDocument } from '../../data/documents'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { FileDialog } from './FileDialog'
import { Source } from './Source'

export function FilePage({ id, part }: { id: string; part: number }) {
  const file = useLiveQuery(() => getDocument(id), [id])
  const subject = useLiveQuery(async () => (file?.categoryId ? await getCategory(file.categoryId) : null), [file?.categoryId])
  const [options, setOptions] = useState(false)
  if (file === undefined) return <section className="page" role="status" aria-label="Loading file" />
  if (!file)
    return (
      <Empty title="File not found" text="It may have been deleted.">
        <a className="go" href="#/library">
          Open library
        </a>
      </Empty>
    )
  const home = subject ? `library/${subject.id}` : 'library'
  return (
    <section className="page wide">
      <a className="back" href={`#/${home}`}>
        <Icon name="back" />
        {subject?.name ?? 'Library'}
      </a>
      <header className="top file-top">
        <h1>{file.name}</h1>
        <button className="round" aria-label="File options" onClick={() => setOptions(true)}>
          <Icon name="more" />
        </button>
      </header>
      {file.status === 'ready' ? (
        <Source file={file} n={Math.min(part, file.partCount)} open={(n) => history.replaceState(null, '', `#/file/${id}/${n}`)} />
      ) : (
        <div className="panel">
          <h2>{file.status === 'failed' ? 'This file could not be read' : 'Reading your file'}</h2>
          <p className="lead" role="status">
            {file.status === 'failed' ? file.error : 'This stays on your device. You can keep using Claynotes while it works.'}
          </p>
          {file.status === 'failed' && (
            <button className="go" onClick={() => void retry(file.id)}>
              Try again
            </button>
          )}
        </div>
      )}
      {options && <FileDialog file={file} close={() => setOptions(false)} removed={() => go(home)} />}
    </section>
  )
}
