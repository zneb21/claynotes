import { useState } from 'react'
import type { Category, Doc } from '../../data/db'
import { SubjectArt } from '../../ui/Art'
import { useSurface } from '../../ui/color'
import { Icon } from '../../ui/Icon'
import { Piece } from '../../ui/Mascot'
import { kindPieces, plural } from './labels'

/** '' is everything, then `subject:<id>` (an empty id is Unsorted) or `file:<id>`. */
export type Scope = string
type Counts = { total: number; due?: number }

type Props = {
  subjects: Category[]
  files: Doc[]
  /** How many questions or cards a file or subject holds. Nothing is offered when it holds none. */
  count: (scope: Scope) => Counts
  unit: string
  /** Choosing marks one tile. Without it, every tile opens right away. */
  choose?: { value: Scope; set: (scope: Scope) => void }
  open?: (scope: Scope) => string
}

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

export function Tile({ name, scope, subject, tone, piece, counts, unit, choose, open }: { name: string; scope: Scope; subject?: Category; tone: string; piece?: string; counts: Counts } & Pick<Props, 'unit' | 'choose' | 'open'>) {
  const surface = useSurface(subject?.color ?? tone)
  const inside = (
    <>
      <span className="scope-art">{subject ? <SubjectArt subject={subject} /> : <Piece name={piece!} />}</span>
      <span className="scope-name">
        <b>{name}</b>
        <span>{plural(counts.total, unit)}</span>
      </span>
      {counts.due !== undefined && <em>{counts.due ? `${counts.due} due` : 'Up to date'}</em>}
      {choose && (
        <i className="tick" aria-hidden="true">
          <Icon name="check" />
        </i>
      )}
    </>
  )
  const look = { className: `scope ${surface.className}`, style: surface.style }
  return choose ? (
    <button type="button" {...look} aria-pressed={choose.value === scope} onClick={() => choose.set(scope)}>
      {inside}
    </button>
  ) : (
    <a {...look} href={`#/${open!(scope)}`}>
      {inside}
    </a>
  )
}

/** Subjects as clay tiles with a search box, for choosing what to study. */
export function ScopePicker({ subjects, files, count, unit, choose, open }: Props) {
  const [query, setQuery] = useState('')
  const words = plain(query).split(/\s+/).filter(Boolean)
  const matches = (name: string) => words.every((w) => plain(name).includes(w))
  const chosenFile = choose?.value.startsWith('file:') ? files.find((f) => `file:${f.id}` === choose.value) : undefined
  // A chosen file keeps its subject open, so the others beside it stay in reach.
  const within = choose?.value.startsWith('subject:') ? choose.value.slice(8) : chosenFile?.categoryId
  const tiles = subjects.filter((s) => count(`subject:${s.id}`).total > 0 && matches(s.name))
  const loose = files.some((f) => !f.categoryId && count(`file:${f.id}`).total > 0) && matches('Unsorted')
  const shownFiles = files.filter((f) => count(`file:${f.id}`).total > 0 && (words.length ? matches(f.name) : choose ? f.categoryId === within : true))
  const tile = { unit, choose, open }
  return (
    <div className="picker">
      <label className="search">
        <Icon name="search" />
        <input type="search" value={query} placeholder="Find a subject or file" aria-label="Find a subject or file" autoComplete="off" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
      </label>
      <div className="scopes" role={choose && 'group'} aria-label={choose && 'What to cover'}>
        {!words.length && <Tile name="Everything" scope="" tone="sky" piece="books" counts={count('')} {...tile} />}
        {tiles.map((s) => (
          <Tile key={s.id} name={s.name} scope={`subject:${s.id}`} subject={s} tone="" counts={count(`subject:${s.id}`)} {...tile} />
        ))}
        {loose && <Tile name="Unsorted" scope="subject:" tone="sand" piece="folder-simple" counts={count('subject:')} {...tile} />}
      </div>
      {shownFiles.length > 0 && (
        <>
          <p className="picker-or">{words.length ? 'Files' : 'Or just one file'}</p>
          <div className="scope-files">
            {shownFiles.slice(0, 24).map((f) => {
              const scope = `file:${f.id}`
              const inside = (
                <>
                  <Piece name={kindPieces[f.kind]} />
                  <span>{f.name}</span>
                </>
              )
              return choose ? (
                <button type="button" key={f.id} aria-pressed={choose.value === scope} onClick={() => choose.set(choose.value === scope ? `subject:${f.categoryId}` : scope)}>
                  {inside}
                </button>
              ) : (
                <a key={f.id} href={`#/${open!(scope)}`}>
                  {inside}
                </a>
              )
            })}
          </div>
          {shownFiles.length > 24 && <p className="hint">{shownFiles.length - 24} more. Search to find them.</p>}
        </>
      )}
      {words.length > 0 && !tiles.length && !loose && !shownFiles.length && <p className="lead" role="status">Nothing found for “{query.trim()}”.</p>}
    </div>
  )
}
