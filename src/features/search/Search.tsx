import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { search, type Entry, type Hit } from '../../core/search/search'
import { readEntries } from '../../data/search'
import { store } from '../../app/store'
import { Stage } from '../../ui/Stage'
import { Icon } from '../../ui/Icon'
import { Marked } from '../../ui/Marked'

const groups: Record<Entry['kind'], string> = { file: 'Files', note: 'Notes', card: 'Flashcards', text: 'In the original text' }
/** Kept while the app is open, so going back from a result shows the same list. */
const last = store('')

export function Search() {
  const [entries, setEntries] = useState<Entry[]>()
  const query = last.use()
  const asked = useDeferredValue(query)
  useEffect(() => void readEntries().then(setEntries), [])
  const hits = useMemo(() => (entries ? search(entries, asked) : []), [entries, asked])
  const terms = asked.trim().split(/\s+/).filter((t) => t.length > 1)
  const kinds = [...new Set(hits.map((h) => h.kind))]
  return (
    <section className="page">
      <a className="back" href="#/library">
        <Icon name="back" />
        Library
      </a>
      <Stage pose="peek" tone="sky" title="Search" text="Notes, flashcards and the original text of every file." />
      <label className="search">
        <Icon name="search" />
        <input type="search" autoFocus aria-label="Search everything" placeholder="Search notes, cards and files" value={query} onChange={(e) => last.set(e.target.value)} />
      </label>
      <p className="hint" role="status">
        {asked.trim().length < 2 ? 'Finds words in your notes, flashcards and the original text.' : !entries ? 'Looking…' : hits.length ? '' : `Nothing found for “${asked.trim()}”. Try fewer or shorter words.`}
      </p>
      {kinds.map((kind) => (
        <div className="panel" key={kind}>
          <h2>{groups[kind]}</h2>
          <ul className="hits">
            {hits
              .filter((h) => h.kind === kind)
              .map((h, i) => (
                <li key={i}>
                  <HitLink hit={h} terms={terms} />
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

const HitLink = ({ hit, terms }: { hit: Hit; terms: string[] }) => (
  <a href={`#/${hit.link}`}>
    {hit.title && (
      <b>
        <Marked text={hit.title} terms={terms} part />
      </b>
    )}
    {hit.snippet && (
      <span>
        <Marked text={hit.snippet} terms={terms} part />
      </span>
    )}
    {hit.where && <small>{hit.where}</small>}
  </a>
)
