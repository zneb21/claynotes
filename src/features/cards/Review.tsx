import { useCallback, useEffect, useState } from 'react'
import type { Card } from '../../data/db'
import { listCards, listDue, reviewCard } from '../../data/study'
import { previewReview, ratings, wait, type RatingValue } from '../../core/schedule/schedule'
import { canSpeak, hush, speak } from '../../app/voice'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { plural } from '../library/labels'
import { CardDialog } from './CardList'

const scopeOf = (id: string) => {
  const [kind, value] = id.split(':')
  return kind === 'file' ? { documentId: value } : kind === 'subject' ? { categoryId: value } : {}
}

/** Shows due cards first. Opened from one file, it reviews all of that file's cards if none are due. */
async function load(id: string) {
  const due = await listDue(scopeOf(id))
  return due.length || id === 'due' ? due : listCards(scopeOf(id))
}

export function Review({ id }: { id: string }) {
  const [queue, setQueue] = useState<Card[]>()
  const [open, setOpen] = useState(false)
  const [next, setNext] = useState<Record<RatingValue, number>>()
  const [done, setDone] = useState(0)
  const [editing, setEditing] = useState(false)
  const card = queue?.[0]
  const back = id.startsWith('file:') ? `#/file/${id.slice(5)}` : id.startsWith('subject:') ? `#/library/${id.slice(8)}` : '#/today'

  useEffect(() => {
    void load(id).then(setQueue)
  }, [id])

  const show = useCallback(async () => {
    if (!card) return
    setNext(await previewReview(card))
    setOpen(true)
  }, [card])

  const rate = useCallback(
    async (rating: RatingValue) => {
      if (!card) return
      setOpen(false)
      if (canSpeak) hush()
      setNext(undefined)
      const updated = await reviewCard(card, rating)
      // A forgotten card comes round again before the session ends.
      setQueue((q) => [...q!.slice(1), ...(rating === 1 ? [updated] : [])])
      if (rating !== 1) setDone((n) => n + 1)
    },
    [card],
  )

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (editing || e.repeat || (e.target instanceof HTMLElement && e.target.closest('button,a,input,textarea') && e.key !== '1' && e.key !== '2' && e.key !== '3' && e.key !== '4')) return
      if (!open && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        void show()
      } else if (open && '1234'.includes(e.key)) void rate(Number(e.key) as RatingValue)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [open, editing, show, rate])

  if (!queue) return <section className="page" role="status" aria-label="Loading cards" />
  if (!card)
    return (
      <Empty title={done ? 'All caught up' : 'Nothing due'} text={done ? `You reviewed ${plural(done, 'card')}. Each one comes back just before you would forget it.` : 'Your cards come back here when it is time to see them again.'}>
        <a className="go" href={back}>
          Done
        </a>
      </Empty>
    )
  return (
    <section className="quiz">
      <div className="quiz-top">
        <a className="back" href={back}>
          <Icon name="close" />
          Stop
        </a>
        <span role="status">{plural(queue.length, 'card')} left</span>
        {canSpeak && (
          <button className="round" aria-label={open ? 'Read the answer aloud' : 'Read the question aloud'} onClick={() => speak(`${card.id}${open}`, [open ? card.back : card.front])}>
            <Icon name="sound" />
          </button>
        )}
        <button className="round" aria-label="Edit this card" onClick={() => setEditing(true)}>
          <Icon name="edit" />
        </button>
      </div>
      <div className="ask flash" data-open={open || undefined}>
        {card.topic && <p className="kick">{card.topic}</p>}
        <h1>{card.front}</h1>
        {open && <p className="flash-back">{card.back}</p>}
      </div>
      <div className="feedback" aria-live="polite">
        {open && next ? (
          <div className="rates" role="group" aria-label="How well did you remember?">
            {([1, 2, 3, 4] as const).map((r) => (
              <button key={r} className="choice rate" onClick={() => void rate(r)}>
                <b>{ratings[r]}</b>
                <span>{wait(next[r])}</span>
              </button>
            ))}
          </div>
        ) : (
          <button className="go" onClick={() => void show()}>
            Show answer
          </button>
        )}
      </div>
      {editing && (
        <CardDialog
          card={card}
          close={() => {
            setEditing(false)
            void listCards(scopeOf(id)).then((all) => setQueue((q) => q!.flatMap((c) => all.find((x) => x.id === c.id) ?? [])))
          }}
        />
      )}
    </section>
  )
}
