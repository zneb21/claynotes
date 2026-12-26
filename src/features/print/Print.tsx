import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { adding } from '../../app/adding'
import { printCourse, printDesign, printLength, printName, printPaper, printText } from '../../app/prefs'
import { canShareFiles, printFile, saveFile } from '../../app/saveFile'
import { toast } from '../../app/toast'
import { listCategories } from '../../data/categories'
import type { Category, Doc } from '../../data/db'
import { listDocuments } from '../../data/documents'
import { listCards } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Mascot, Piece } from '../../ui/Mascot'
import { Head, Stage } from '../../ui/Stage'
import { kindPieces, plural } from '../library/labels'
import { Tile } from '../library/ScopePicker'
import { makeReviewer, type Choice } from './make'
import { Preview } from './Preview'
import { Thumb } from './Thumb'

const designs = [
  ['otter', 'Otter', 'Clay headings, your subject icon and the otter'],
  ['simple', 'Simple', 'Plain coloured headings. Uses less ink'],
] as const
const lengths = [[1, 'Short'], [2, 'Standard'], [3, 'Detailed']] as const
const paperNames = [['a4', 'A4'], ['short', 'Short (Letter)'], ['long', 'Long (8.5 x 13)'], ['b5', 'B5']] as const
const sizes = [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']] as const

function Seg<T extends string | number>({ label, options, value, set }: { label: string; options: readonly (readonly [T, string])[]; value: T; set: (v: T) => void }) {
  return (
    <div className="set">
      <span>{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {options.map(([v, name]) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}

type Ready = NonNullable<Awaited<ReturnType<typeof makeReviewer>>>
/** `key` is what it was made from. When the choices have moved on, a newer one is on its way. */
type Made = { key: string; state: 'ready' | 'empty' | 'failed'; file?: Ready }

function Maker({ subjects, files, cards, from }: { subjects: Category[]; files: Doc[]; cards: { categoryId: string; documentId: string; source: string }[]; from: string }) {
  const own = (id: string) => cards.some((c) => c.categoryId === id && !c.documentId && c.source === 'you')
  const groups = [...subjects.map((s) => ({ id: s.id, subject: s as Category | null })), { id: '', subject: null }]
    .map((g) => ({ ...g, files: files.filter((f) => f.categoryId === g.id) }))
    .filter((g) => g.files.length || own(g.id))
  const [picked, setPicked] = useState<string[]>(() => {
    const [kind, id = ''] = from.split(':')
    return kind === 'file' ? id.split(',').map((f) => `file:${f}`) : kind === 'subject' ? [`subject:${id}`, ...files.filter((f) => f.categoryId === id).map((f) => `file:${f.id}`)] : []
  })
  const design = printDesign.use()
  const length = printLength.use()
  const paper = printPaper.use()
  const text = printText.use()
  const name = printName.use()
  const course = printCourse.use()
  const [made, setMade] = useState<Made>()
  const [busy, setBusy] = useState(false)

  // A subject is in when any of its files is, or when it was picked for its own cards.
  const has = (g: (typeof groups)[number]) => picked.includes(`subject:${g.id}`) || g.files.some((f) => picked.includes(`file:${f.id}`))
  const toggleSubject = (g: (typeof groups)[number]) => {
    const all = [`subject:${g.id}`, ...g.files.map((f) => `file:${f.id}`)]
    setPicked(has(g) ? picked.filter((p) => !all.includes(p)) : [...picked, ...all])
  }
  const toggleFile = (g: (typeof groups)[number], id: string) => {
    const next = picked.includes(`file:${id}`) ? picked.filter((p) => p !== `file:${id}`) : [...picked, `file:${id}`]
    const none = !g.files.some((f) => next.includes(`file:${f.id}`))
    setPicked(none && !own(g.id) ? next.filter((p) => p !== `subject:${g.id}`) : next)
  }
  const choices: Choice[] = groups.filter(has).map((g) => ({ subject: g.subject, files: g.files.filter((f) => picked.includes(`file:${f.id}`)), cards: picked.includes(`subject:${g.id}`) }))
  const count = choices.reduce((n, c) => n + c.files.length, 0)
  /** Changes when the pages would, so that nothing is made twice. */
  const key = JSON.stringify([choices.map((c) => [c.subject, c.cards, c.files.map((f) => [f.id, f.updatedAt])]), design, length, paper, text, name, course])
  const latest = useRef(choices)
  useEffect(() => {
    latest.current = choices
  })

  useEffect(() => {
    if (!latest.current.length) return
    const control = new AbortController()
    // Waits for typing and quick taps to settle.
    const timer = setTimeout(() => {
      makeReviewer(latest.current, length, { design, paper, text, name: name.trim(), course: course.trim() }, control.signal).then(
        (file) => !control.signal.aborted && setMade(file ? { key, state: 'ready', file } : { key, state: 'empty' }),
        () => !control.signal.aborted && setMade({ key, state: 'failed' }),
      )
    }, 350)
    return () => {
      control.abort()
      clearTimeout(timer)
    }
  }, [key, length, design, paper, text, name, course])

  const share = canShareFiles()
  const file = choices.length ? made?.file : undefined
  const state = made?.key === key ? made.state : 'making'
  const save = async (how: (blob: Blob, name: string) => Promise<boolean>) => {
    if (!file) return
    setBusy(true)
    try {
      await how(file.blob, file.name)
    } catch {
      toast('The file could not be saved. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="print">
      <div className="panel print-what">
          <Head icon="books" title="What to include" />
          <p className="lead">Pick one or more. Each subject starts on a new page.</p>
          <div className="scopes" role="group" aria-label="Subjects">
            {groups.map((g) => (
              <Tile
                key={g.id}
                name={g.subject?.name ?? 'Unsorted'}
                scope={g.id}
                {...(g.subject ? { subject: g.subject } : { piece: 'folder-simple' })}
                tone="sand"
                counts={{ total: g.files.length }}
                unit="file"
                choose={{ value: has(g) ? g.id : 'none', set: () => toggleSubject(g) }}
              />
            ))}
          </div>
          {groups.filter((g) => has(g) && g.files.length > 1).map((g) => (
            <div key={g.id} className="print-files" role="group" aria-label={`Files in ${g.subject?.name ?? 'Unsorted'}`}>
              <p>Files in {g.subject?.name ?? 'Unsorted'}</p>
              <div className="scope-files">
                {g.files.map((f) => (
                  <button type="button" key={f.id} aria-pressed={picked.includes(`file:${f.id}`)} onClick={() => toggleFile(g, f.id)}>
                    <Piece name={kindPieces[f.kind]} />
                    <span>{f.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      <div className="panel print-result" aria-busy={choices.length > 0 && state === 'making'}>
        <div className="panel-top">
          <div>
            <h2>Preview</h2>
            <p role="status">
              {!choices.length ? 'Nothing chosen yet' : state === 'making' ? 'Making your reviewer' : file && state === 'ready' ? `${plural(file.pages, 'page')}${count ? ` from ${plural(count, 'file')}` : ''}` : ''}
            </p>
          </div>
          {file && (
            <div className="row">
              {!share && (
                <button className="txt" disabled={busy || state !== 'ready'} onClick={() => void save(printFile)}>
                  Print
                </button>
              )}
              <button className="go" disabled={busy || state !== 'ready'} onClick={() => void save(saveFile)}>
                {share ? 'Save or print' : 'Save PDF'}
              </button>
            </div>
          )}
        </div>
        {file ? (
          <Preview blob={file.blob} paper={paper} />
        ) : (
          <div className="print-none">
            <Mascot pose={choices.length && state === 'failed' ? 'oops' : 'peek'} />
            <p className="lead">
              {!choices.length
                ? 'Choose a subject and your reviewer appears here.'
                : state === 'empty'
                  ? 'There are no notes to print here yet. Try another file, or wait until it has been read.'
                  : state === 'failed'
                    ? 'Your reviewer could not be made. Change a choice to try again.'
                    : 'This takes a few seconds.'}
            </p>
          </div>
        )}
      </div>
        <div className="panel print-how">
          <Head icon="palette" title="How it looks" />
          <div className="designs" role="group" aria-label="Design">
            {designs.map(([id, title, about]) => (
              <button type="button" key={id} aria-pressed={design === id} onClick={() => printDesign.set(id)}>
                <Thumb design={id} color={choices[0]?.subject?.color ?? 'sage'} />
                <b>{title}</b>
                <span>{about}</span>
              </button>
            ))}
          </div>
          <Seg label="Length" options={lengths} value={length} set={printLength.set} />
          <Seg label="Text size" options={sizes} value={text} set={printText.set} />
          <label className="field">
            Paper
            <select value={paper} onChange={(e) => printPaper.set(e.target.value as typeof paper)}>
              {paperNames.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <div className="print-who">
            <label className="field">
              Your name (optional)
              <input value={name} maxLength={50} autoComplete="off" onChange={(e) => printName.set(e.target.value)} />
            </label>
            <label className="field">
              Class or section (optional)
              <input value={course} maxLength={50} autoComplete="off" onChange={(e) => printCourse.set(e.target.value)} />
            </label>
          </div>
        </div>
    </div>
  )
}

export function Print({ from }: { from: string }) {
  const data = useLiveQuery(async () => {
    const [subjects, files, cards] = await Promise.all([listCategories(), listDocuments(), listCards()])
    return { subjects, files: files.filter((f) => f.status === 'ready'), cards }
  })
  if (!data) return <section className="page" role="status" aria-label="Loading" />
  const { subjects, files, cards } = data
  if (!files.length && !cards.length)
    return (
      <Empty pose="read" title="Nothing to print yet" text="Add a file first. Its notes become a reviewer you can print.">
        <button className="go" onClick={() => adding.set({ to: '' })}>
          Add files
        </button>
      </Empty>
    )
  const [kind, id = ''] = from.split(':')
  const file = kind === 'file' ? files.find((f) => f.id === id) : undefined
  const subject = kind === 'subject' ? subjects.find((s) => s.id === id) : undefined
  const [path, back] = file ? [`file/${file.id}`, 'Notes'] : subject ? [`library/${subject.id}`, subject.name] : ['library', 'Library']
  return (
    <section className="page wide">
      <a className="back" href={`#/${path}`}>
        <Icon name="back" />
        <span>{back}</span>
      </a>
      <Stage pose="read" tone={file ? (subjects.find((s) => s.id === file.categoryId)?.color ?? 'sage') : (subject?.color ?? 'sage')} title="Printable reviewer" text="Your notes on neat two-column pages, in your subject's colour." />
      <Maker subjects={subjects} files={files} cards={cards} from={from} />
    </section>
  )
}
