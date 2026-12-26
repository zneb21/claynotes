import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { startQuiz } from '../../app/quizStart'
import { pickQuestions } from '../../core/quiz/pick'
import { GOAL_DAYS } from '../../core/grade/progress'
import { getCategory } from '../../data/categories'
import { getProgress, getTopicMap, type TopicStone } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Mascot, Piece } from '../../ui/Mascot'
import { Head, Stage } from '../../ui/Stage'
import { Days } from '../progress/TopicList'
import { plural } from '../library/labels'

const looks = {
  done: ['Finished', 'medal'],
  good: ['Going well', 'leaf'],
  weak: ['Needs work', 'target'],
  new: ['Getting started', 'pencil'],
  none: ['Not started', ''],
} as const
const lookOf = ({ progress: p }: TopicStone): keyof typeof looks => (!p ? 'none' : p.days >= GOAL_DAYS ? 'done' : p.state)

const STEP = 168
const ROW = 176

/** Stones lie left to right, then right to left, so the path never jumps back across the page. */
function layout(n: number, width: number) {
  const columns = Math.max(2, Math.min(6, Math.floor(width / STEP)))
  const gap = width / columns
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / columns)
    const place = i % columns
    return { x: gap * ((row % 2 ? columns - 1 - place : place) + 0.5), y: 54 + row * ROW + (place % 2 ? 26 : 0) }
  })
}

function Trail({ stones, here, picked, pick }: { stones: TopicStone[]; here?: string; picked?: string; pick: (key: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e!.contentRect.width))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  const spots = layout(stones.length, width)
  const path = spots
    .map((p, i) => {
      const last = spots[i - 1]
      if (!last) return `M${p.x} ${p.y}`
      const turn = Math.abs(p.x - last.x) < 4
      const side = p.x > width / 2 ? 70 : -70
      return turn ? `C${last.x + side} ${last.y + 30} ${p.x + side} ${p.y - 30} ${p.x} ${p.y}` : `C${(last.x + p.x) / 2} ${last.y} ${(last.x + p.x) / 2} ${p.y} ${p.x} ${p.y}`
    })
    .join('')
  return (
    <div className="trail-map" ref={box} style={{ height: (spots.at(-1)?.y ?? 0) + 122 }}>
      {width > 0 && (
        <>
          <svg aria-hidden="true" width={width} height="100%">
            <path d={path} />
          </svg>
          <ol>
            {stones.map((s, i) => {
              const look = lookOf(s)
              const [name, piece] = looks[look]
              return (
                <li key={s.key} style={{ left: spots[i]!.x, top: spots[i]!.y }}>
                  {here === s.key && <Mascot pose="float" className="here" />}
                  <button className={`stone ${look}`} aria-pressed={picked === s.key} onClick={() => pick(s.key)}>
                    <i aria-hidden="true">{piece ? <Piece name={piece} /> : i + 1}</i>
                    <b>{s.topic}</b>
                    <span>{name}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </div>
  )
}

export function TopicMap({ id }: { id: string }) {
  const data = useLiveQuery(async () => ({ subject: await getCategory(id), files: await getTopicMap(id) }), [id])
  const [picked, setPicked] = useState<string>()
  if (!data) return <section className="page" role="status" aria-label="Loading the map" />
  const files = data.files.filter((f) => f.topics.length)
  const all = files.flatMap((f) => f.topics)
  if (!data.subject || !all.length)
    return (
      <Empty pose="read" title="No map yet" text="Add a file to this subject and its topics appear here as stepping stones.">
        <a className="go" href={data.subject ? `#/library/${id}` : '#/library'}>
          Go back
        </a>
      </Empty>
    )
  const done = all.filter((t) => lookOf(t) === 'done').length
  const next = all.find((t) => lookOf(t) !== 'done')
  const chosen = picked ?? next?.key ?? all[0]!.key

  async function quiz(stone: TopicStone) {
    const { answers, topics } = await getProgress()
    startQuiz(stone.topic, pickQuestions(stone.questions, answers, topics, { count: 10, types: ['choice', 'truefalse', 'blank', 'identify'], difficulty: 'any' }))
  }
  return (
    <section className="page">
      <a className="back" href={`#/library/${id}`}>
        <Icon name="back" />
        {data.subject.name}
      </a>
      <Stage pose="wave" tone={data.subject.color} title="Topic map" text={`${done} of ${plural(all.length, 'topic')} finished. ${next ? 'The otter is resting on the next one.' : 'You crossed the whole pond.'}`} />
      {files.map(({ file, topics }) => {
        const stone = topics.find((t) => t.key === chosen)
        return (
          <div className="panel" key={file.id}>
            <Head icon="notebook" title={file.name} />
            <Trail stones={topics} pick={setPicked} picked={chosen} {...(next && { here: next.key })} />
            {stone && (
              <div className="stone-card" role="status">
                <div>
                  <b>{stone.topic}</b>
                  <p>{stone.progress ? `${stone.progress.recentCorrect} of your last ${stone.progress.recentTotal} right.` : 'You have not been asked about this yet.'} Recall it on {GOAL_DAYS} different days to finish it.</p>
                </div>
                <Days n={stone.progress?.days ?? 0} />
                <div className="row">
                  {stone.questions.length > 0 && (
                    <button className="go" onClick={() => void quiz(stone)}>
                      Quiz me on this
                    </button>
                  )}
                  <a className="txt" href={`#/file/${file.id}`}>
                    Read the notes
                  </a>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
