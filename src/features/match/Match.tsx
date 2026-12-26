import { useEffect, useState } from 'react'
import { deal, FEWEST, type Tile } from '../../core/match'
import type { Card } from '../../data/db'
import { listCards } from '../../data/study'
import { Empty } from '../../ui/Empty'
import { Icon } from '../../ui/Icon'
import { Confetti } from '../../ui/Mascot'
import { homeOf, scopeOf } from '../cards/scope'

type Pick = { side: 'left' | 'right'; id: string }
type Game = { left: Tile[]; right: Tile[]; startedAt: number }

type TilesProps = { side: Pick['side']; label: string; tiles: Tile[]; picked: Pick | undefined; found: string[]; wrong: string[]; tap: (side: Pick['side'], tile: string) => void }

const Tiles = ({ side, label, tiles, picked, found, wrong, tap }: TilesProps) => (
  <div className="tiles" role="group" aria-label={label}>
    {tiles.map((t) => {
      const done = found.includes(t.id)
      return (
        <button
          key={t.id}
          className={`tile ${side} ${wrong.includes(`${side}${t.id}`) ? 'miss' : ''}`}
          aria-pressed={picked?.side === side && picked.id === t.id}
          disabled={done}
          data-long={t.text.length > 70 || undefined}
          onClick={() => tap(side, t.id)}
        >
          {done && <Icon name="check" />}
          <span>{t.text}</span>
        </button>
      )
    })}
  </div>
)

export function Match({ id }: { id: string }) {
  const [cards, setCards] = useState<Card[]>()
  const [game, setGame] = useState<Game>()
  const [picked, setPicked] = useState<Pick>()
  const [found, setFound] = useState<string[]>([])
  const [wrong, setWrong] = useState<string[]>([])
  const [misses, setMisses] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const back = homeOf(id)

  const start = (from: Card[]) => {
    setGame({ ...deal(from), startedAt: Date.now() })
    setPicked(undefined)
    setFound([])
    setWrong([])
    setMisses(0)
  }
  useEffect(() => {
    let live = true
    void listCards(scopeOf(id)).then((all) => {
      if (!live) return
      setCards(all)
      start(all)
    })
    return () => {
      live = false
    }
  }, [id])
  useEffect(() => {
    if (!wrong.length) return
    const timer = setTimeout(() => setWrong([]), 700)
    return () => clearTimeout(timer)
  }, [wrong])

  if (!cards || !game) return <section className="page" role="status" aria-label="Loading the game" />
  if (game.left.length < FEWEST)
    return (
      <Empty pose="read" title="Not enough short cards" text={`The game needs at least ${FEWEST} short flashcards. Add a few, then come back.`}>
        <a className="go" href={back}>
          Go back
        </a>
      </Empty>
    )
  if (found.length === game.left.length)
    return (
      <>
        <Empty pose="cheer" title="All matched" text={`${game.left.length} pairs in ${seconds} seconds, ${misses ? `with ${misses} ${misses === 1 ? 'miss' : 'misses'}` : 'without a miss'}.`}>
          <div className="pair">
            <button className="go" onClick={() => start(cards)}>
              Play again
            </button>
            <a className="txt" href={back}>
              Done
            </a>
          </div>
        </Empty>
        <Confetti />
      </>
    )

  const tap = (side: Pick['side'], tile: string) => {
    if (!picked || picked.side === side) return setPicked(picked?.id === tile && picked.side === side ? undefined : { side, id: tile })
    setPicked(undefined)
    if (picked.id !== tile) {
      setMisses((n) => n + 1)
      return setWrong([`${picked.side}${picked.id}`, `${side}${tile}`])
    }
    setFound([...found, tile])
    setSeconds(Math.max(1, Math.round((Date.now() - game.startedAt) / 1000)))
  }
  const shared = { picked, found, wrong, tap }
  return (
    <section className="quiz match">
      <h1 className="sr">Match game</h1>
      <div className="quiz-top">
        <a className="back" href={back}>
          <Icon name="close" />
          Stop
        </a>
        <span className="track">
          <span role="status">
            {wrong.length ? 'Not a pair. Try again.' : found.length ? `${found.length} of ${game.left.length} matched` : 'Tap a card, then its partner'}
          </span>
          <span className="meter good" aria-hidden="true">
            <i style={{ width: `${(found.length / game.left.length) * 100}%` }} />
          </span>
        </span>
      </div>
      <div className="match-board">
        <Tiles side="left" label="Terms" {...shared} tiles={game.left} />
        <Tiles side="right" label="Definitions" {...shared} tiles={game.right} />
      </div>
    </section>
  )
}
