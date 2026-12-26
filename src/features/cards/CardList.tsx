import { useMemo, useState } from 'react'
import { cardFirst } from '../../app/prefs'
import { toast } from '../../app/toast'
import type { Card } from '../../data/db'
import { addCard, deleteItem, editItem } from '../../data/study'
import { EditDialog } from '../../ui/EditDialog'
import { matchable, FEWEST } from '../../core/match'
import { hideTerm, oneLine, sidesOf } from '../../core/sides'
import { Icon } from '../../ui/Icon'
import { FirstSide } from './FirstSide'
import { PictureCards } from './PictureCards'

export async function removeCard(card: Card) {
  toast('Deleted card', await deleteItem('cards', card.id))
}

export function CardDialog({ card, close }: { card: Card; close: () => void }) {
  // A card with a hint keeps its full wording, or the hint would be lost.
  const { front, hint } = sidesOf(card)
  const shown = hint ? card.front : front
  return (
    <EditDialog
      title="Edit card"
      close={close}
      fields={[
        { name: 'front', label: 'Term', value: shown },
        { name: 'back', label: 'Definition', value: card.back, rows: 4 },
      ]}
      save={(v) => editItem('cards', card.id, { ...v, front: v.front === shown ? card.front : v.front! })}
      remove={{ label: 'Delete card', run: () => removeCard(card) }}
    />
  )
}

function MiniCard({ card, edit }: { card: Card; edit: () => void }) {
  const [open, setOpen] = useState(false)
  const sides = sidesOf(card)
  const swapped = cardFirst.use() === 'definition' && sides.term
  const name = oneLine(sides)
  const term = (
    <span className="mini-term">
      <b>{sides.front}</b>
      {sides.hint && <small>{sides.hint}</small>}
    </span>
  )
  return (
    <li>
      <button className="flip mini" data-open={open || undefined} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="mini-front" aria-hidden={open}>
          {swapped ? hideTerm(sides.back, sides.front) : term}
        </span>
        <span className="mini-back" aria-hidden={!open}>
          {swapped ? term : sides.back}
        </span>
      </button>
      <span className="mini-tools">
        <button className="round" aria-label={`Edit card: ${name}`} onClick={edit}>
          <Icon name="edit" />
        </button>
        <button className="round" aria-label={`Delete card: ${name}`} onClick={() => void removeCard(card)}>
          <Icon name="trash" />
        </button>
      </span>
    </li>
  )
}

type Props = { cards?: Card[]; documentId?: string; categoryId: string; study: string }
const STEP = 24

export function CardList({ cards, documentId = '', categoryId, study }: Props) {
  const [editing, setEditing] = useState<Card>()
  const [adding, setAdding] = useState(false)
  const [covering, setCovering] = useState(false)
  const playable = useMemo(() => matchable(cards ?? []).length >= FEWEST, [cards])
  const [shown, setShown] = useState(STEP)
  return (
    <>
      <div className="card-tools">
        {!!cards?.length && (
          <a className="go" href={`#/${study}`}>
            Review these cards
          </a>
        )}
        {playable && (
          <a className="txt" href={`#/${study.replace('cards/', 'match/')}`}>
            Match game
          </a>
        )}
        <button className="txt" onClick={() => setAdding(true)}>
          Add a card
        </button>
        <button className="txt" onClick={() => setCovering(true)}>
          Picture cards
        </button>
      </div>
      {!!cards?.length && (
        <div className="card-tools">
          <FirstSide />
          <span className="hint">Tap a card to turn it.</span>
        </div>
      )}
      {cards?.length === 0 && <p className="lead">No flashcards yet.</p>}
      <ul className="cards">
        {cards?.slice(0, shown).map((c) => (
          <MiniCard key={c.id} card={c} edit={() => setEditing(c)} />
        ))}
      </ul>
      {cards && cards.length > shown && (
        <button className="txt" onClick={() => setShown(shown + STEP * 2)}>
          Show more cards
        </button>
      )}
      {editing && <CardDialog card={editing} close={() => setEditing(undefined)} />}
      {covering && <PictureCards documentId={documentId} categoryId={categoryId} close={() => setCovering(false)} />}
      {adding && (
        <EditDialog
          title="New card"
          saveLabel="Add card"
          close={() => setAdding(false)}
          fields={[
            { name: 'front', label: 'Term', value: '' },
            { name: 'back', label: 'Definition', value: '', rows: 4 },
          ]}
          save={(v) => addCard({ front: v.front!, back: v.back!, documentId, categoryId, topic: '' })}
        />
      )}
    </>
  )
}
