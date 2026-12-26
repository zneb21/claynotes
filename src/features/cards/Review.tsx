import { useCallback, useEffect, useState } from 'react'
import type { Card } from '../../data/db'
import { listCards, listDue, reviewCard } from '../../data/study'
import { cardCheer } from '../../core/cheer/cheer'
import { previewReview, ratings, wait, type RatingValue } from '../../core/schedule/schedule'
import { canSpeak, hush, speak } from '../../app/voice'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Confetti, Mascot } from '../../ui/Mascot'
import { plural } from '../library/labels'
import { CardDialog } from './CardList'
import { FlipCard } from './FlipCard'

const scopeOf = (id: string) => {
  const at = id.indexOf(':')
  const [kind, value] = [id.slice(0, at), id.slice(at + 1)]
  return kind === 'file' ? { documentId: value } : kind === 'subject' ? { categoryId: value } : {}
}

/** Shows due cards first. Opened from one file or subject, it reviews all of those cards if none are due. */
async function load(id: string) {
  const due = await listDue(scopeOf(id))
  return due.length || id === 'due' ? due : listCards(scopeOf(id))
}

export function Review({ id }: { id: string }) {
  const [queue, setQueue] = useState<Card[]>()
  /** Which side is up. `seen` stays true once the answer was shown, so turning back does not hide the ratings. */
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(false)
  const [next, setNext] = useState<Record<RatingValue, number>>()
  const [done, setDone] = useState(0)
  const [turns, setTurns] = useState(0)
  const [cheer, setCheer] = useState<{ text: string; good: boolean }>()
  const [editing, setEditing] = useState(false)
  const card = queue?.[0]
  const back = id.startsWith('file:') ? `#/file/${id.slice(5)}` : id.startsWith('subject:') && id.length > 8 ? `#/library/${id.slice(8)}` : '#/cards'

  useEffect(() => {
    void load(id).then(setQueue)
  }, [id])

  const flip = useCallback(async () => {
    if (!card) return
    if (canSpeak) hush()
    if (!seen) setNext(await previewReview(card))
    setSeen(true)
    setOpen((now) => !now)
  }, [card, seen])

  const rate = useCallback(
    async (rating: RatingValue) => {
      if (!card) return
      setOpen(false)
      setSeen(false)
      if (canSpeak) hush()
      setNext(undefined)
      setTurns((n) => n + 1)
      setCheer({ text: cardCheer(rating, turns), good: rating > 1 })
      const updated = await reviewCard(card, rating)
      // A forgotten card comes round again before the session ends.
      setQueue((q) => [...q!.slice(1), ...(rating === 1 ? [updated] : [])])
      if (rating !== 1) setDone((n) => n + 1)
    },
    [card, turns],
  )

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (editing || e.repeat || (e.target instanceof HTMLElement && e.target.closest('button,a,input,textarea') && !'1234'.includes(e.key))) return
      if (e.key === ' ' || (e.key === 'Enter' && !seen)) {
        e.preventDefault()
        void flip()
      } else if (seen && e.key.length === 1 && '1234'.includes(e.key)) void rate(Number(e.key) as RatingValue)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [seen, editing, flip, rate])

  if (!queue) return <section className="page" role="status" aria-label="Loading cards" />
  if (!card)
    return (
      <>
        <Empty pose={done ? 'cheer' : 'sleep'} title={done ? 'All caught up' : 'Nothing due'} text={done ? `You reviewed ${plural(done, 'card')}. Each one comes back just before you would forget it.` : 'Your cards come back here when it is time to see them again.'}>
          <div className="pair">
            <a className="go" href={back === '#/cards' ? '#/today' : back}>
              Done
            </a>
            <a className="txt" href="#/cards">
              Review something else
            </a>
          </div>
        </Empty>
        {done > 0 && <Confetti />}
      </>
    )
  const total = done + queue.length
  return (
    <section className="quiz review">
      <div className="quiz-top">
        <a className="back" href={back}>
          <Icon name="close" />
          Stop
        </a>
        <span className="track">
          <span role="status">{plural(queue.length, 'card')} left</span>
          <span className="meter" aria-hidden="true">
            <i style={{ width: `${(done / total) * 100}%` }} />
          </span>
        </span>
        <span className="quiz-tools">
          {canSpeak && (
            <button className="round" aria-label={open ? 'Read the answer aloud' : 'Read the question aloud'} onClick={() => speak(`${card.id}${open}`, [open ? card.back : card.front])}>
              <Icon name="sound" />
            </button>
          )}
          <button className="round" aria-label="Edit this card" onClick={() => setEditing(true)}>
            <Icon name="edit" />
          </button>
        </span>
      </div>
      <div className="said" role="status">
        {cheer && !seen && (
          <p key={turns} className="bubble">
            <Mascot pose={cheer.good ? 'cheer' : 'oops'} />
            {cheer.text}
          </p>
        )}
      </div>
      <div className="deck" data-left={Math.min(3, queue.length)}>
        <FlipCard key={`${card.id}${turns}`} card={card} open={open} flip={() => void flip()} />
      </div>
      <div className="feedback" aria-live="polite">
        {seen && next ? (
          <div className="rates" role="group" aria-label="How well did you remember?">
            {([1, 2, 3, 4] as const).map((r) => (
              <button key={r} className={`choice rate rate-${r}`} onClick={() => void rate(r)}>
                <b>{ratings[r]}</b>
                <span>{wait(next[r])}</span>
              </button>
            ))}
          </div>
        ) : (
          <button className="go" onClick={() => void flip()}>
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
