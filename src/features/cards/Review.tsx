import { useCallback, useEffect, useState } from 'react'
import type { Card } from '../../data/db'
import { listCards, listDue, reviewCard } from '../../data/study'
import { cardCheer } from '../../core/cheer/cheer'
import { cardFirst } from '../../app/prefs'
import { hideTerm, oneLine, sidesOf } from '../../core/sides'
import { canSpeak, hush, speak } from '../../app/voice'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Confetti, Mascot } from '../../ui/Mascot'
import { Scratch } from '../../ui/Scratch'
import { plural } from '../library/labels'
import { CardDialog } from './CardList'
import { FirstSide } from './FirstSide'
import { FlipCard } from './FlipCard'
import { homeOf, scopeOf } from './scope'

/** Shows due cards first. Opened from one file or subject, it reviews all of those cards if none are due. */
async function load(id: string) {
  const due = await listDue(scopeOf(id))
  return due.length || id === 'due' ? due : listCards(scopeOf(id))
}

export function Review({ id }: { id: string }) {
  const [queue, setQueue] = useState<Card[]>()
  /** Which side is up. `seen` stays true once the answer was shown, so turning back does not hide the two answers. */
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(false)
  const [done, setDone] = useState(0)
  const [turns, setTurns] = useState(0)
  const [cheer, setCheer] = useState<{ text: string; good: boolean }>()
  const [editing, setEditing] = useState(false)
  const card = queue?.[0]
  const back = homeOf(id)
  const first = cardFirst.use()

  useEffect(() => {
    void load(id).then(setQueue)
  }, [id])

  const flip = useCallback(() => {
    if (!card) return
    if (canSpeak) hush()
    setSeen(true)
    setOpen((now) => !now)
  }, [card])

  const rate = useCallback(
    async (rating: 1 | 3) => {
      if (!card) return
      setOpen(false)
      setSeen(false)
      if (canSpeak) hush()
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
      if (editing || e.repeat || (e.target instanceof HTMLElement && e.target.closest('button,a,input,textarea') && !'12'.includes(e.key))) return
      if (e.key === ' ' || (e.key === 'Enter' && !seen)) {
        e.preventDefault()
        flip()
      } else if (seen && (e.key === '1' || e.key === '2')) void rate(e.key === '1' ? 1 : 3)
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
  const sides = sidesOf(card)
  const swapped = first === 'definition' && sides.term
  const spoken = swapped === open ? oneLine(sides) : open ? sides.back : hideTerm(sides.back, sides.front).replaceAll('_____', '…')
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
          <Scratch />
          {canSpeak && (
            <button className="round" aria-label={open ? 'Read the answer aloud' : 'Read the question aloud'} onClick={() => speak(`${card.id}${open}${first}`, [spoken])}>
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
        <FlipCard key={`${card.id}${turns}`} card={card} open={open} flip={() => flip()} />
      </div>
      <div className="feedback" aria-live="polite">
        {seen ? (
          <div className="rates" role="group" aria-label="Did you know it?">
            <button className="go alt" onClick={() => void rate(1)}>
              Still learning
            </button>
            <button className="go" onClick={() => void rate(3)}>
              I knew it
            </button>
          </div>
        ) : (
          <button className="go" onClick={() => flip()}>
            Show answer
          </button>
        )}
      </div>
      {sides.term && (
        <FirstSide
          changed={() => {
            if (canSpeak) hush()
            setOpen(false)
            setSeen(false)
          }}
        />
      )}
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
