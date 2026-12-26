import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { retry } from '../../app/intake'
import { go } from '../../app/route'
import { getCategory } from '../../data/categories'
import { getDocument } from '../../data/documents'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { FileDialog } from './FileDialog'
import { Notes } from '../notes/Notes'
import { Source } from './Source'

export function FilePage({ id, part, asked }: { id: string; part: number; asked: boolean }) {
  const file = useLiveQuery(() => getDocument(id), [id])
  const subject = useLiveQuery(async () => (file?.categoryId ? await getCategory(file.categoryId) : null), [file?.categoryId])
  const [options, setOptions] = useState(false)
  const [page, setPage] = useState(part)
  // On narrow screens the original opens on request, so notes come first.
  const [showing, setShowing] = useState(asked)
  // Someone sent here to check an exact place needs every word of it.
  const [full, setFull] = useState(asked)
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
      <header className="file-top">
        <a className="back" href={`#/${home}`}>
          <Icon name="back" />
          <span>{subject?.name ?? 'Library'}</span>
        </a>
        {file.status === 'ready' && (
          <button className="txt narrow" aria-expanded={showing} onClick={() => setShowing(!showing)}>
            {showing ? 'Hide original' : 'Show original'}
          </button>
        )}
        <button className="round" aria-label="File options" onClick={() => setOptions(true)}>
          <Icon name="more" />
        </button>
      </header>
      {file.status === 'ready' ? (
        <div className="doc" data-showing={showing || undefined}>
          <Source file={file} n={Math.max(1, Math.min(page, file.partCount))} open={setPage} full={full} setFull={setFull} />
          <Notes
            file={file}
            show={(n) => {
              setPage(n)
              setShowing(true)
              setFull(true)
              document.querySelector('.source')?.scrollIntoView({ block: 'nearest' })
            }}
          />
        </div>
      ) : (
        <div className="panel">
          <h2>{file.name}</h2>
          <h2 className="sub">{file.status === 'failed' ? 'This file could not be read' : 'Reading your file'}</h2>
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
