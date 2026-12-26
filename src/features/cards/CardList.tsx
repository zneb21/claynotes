import { useMemo, useState } from 'react'
import { toast } from '../../app/toast'
import type { Card } from '../../data/db'
import { addCard, deleteItem, editItem } from '../../data/study'
import { EditDialog } from '../../ui/EditDialog'
import { matchable, FEWEST } from '../../core/match'
import { Icon } from '../../ui/Icon'
import { PictureCards } from './PictureCards'

export async function removeCard(card: Card) {
  toast('Deleted card', await deleteItem('cards', card.id))
}

export const CardDialog = ({ card, close }: { card: Card; close: () => void }) => (
  <EditDialog
    title="Edit card"
    close={close}
    fields={[
      { name: 'front', label: 'Front', value: card.front },
      { name: 'back', label: 'Back', value: card.back, rows: 4 },
    ]}
    save={(v) => editItem('cards', card.id, v)}
    remove={{ label: 'Delete card', run: () => removeCard(card) }}
  />
)

function MiniCard({ card, edit }: { card: Card; edit: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <li>
      <button className="flip mini" data-open={open || undefined} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="mini-front" aria-hidden={open}>
          <b>{card.front}</b>
        </span>
        <span className="mini-back" aria-hidden={!open}>
          {card.back}
        </span>
      </button>
      <span className="mini-tools">
        <button className="round" aria-label={`Edit card: ${card.front}`} onClick={edit}>
          <Icon name="edit" />
        </button>
        <button className="round" aria-label={`Delete card: ${card.front}`} onClick={() => void removeCard(card)}>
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
        {!!cards?.length && <span className="hint">Tap a card to turn it.</span>}
      </div>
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
            { name: 'front', label: 'Front', value: '' },
            { name: 'back', label: 'Back', value: '', rows: 4 },
          ]}
          save={(v) => addCard({ front: v.front!, back: v.back!, documentId, categoryId, topic: '' })}
        />
      )}
    </>
  )
}
