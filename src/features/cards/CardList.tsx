import { useState } from 'react'
import { toast } from '../../app/toast'
import type { Card } from '../../data/db'
import { addCard, deleteItem, editItem } from '../../data/study'
import { EditDialog } from '../../ui/EditDialog'
import { Icon } from '../../ui/Icon'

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

type Props = { cards?: Card[]; documentId?: string; categoryId: string; study: string }

export function CardList({ cards, documentId = '', categoryId, study }: Props) {
  const [editing, setEditing] = useState<Card>()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <div className="note-tools">
        <button className="txt" onClick={() => setAdding(true)}>
          Add a card
        </button>
        {!!cards?.length && (
          <a className="txt" href={`#/${study}`}>
            Review these cards
          </a>
        )}
      </div>
      {cards?.length === 0 && <p className="lead">No flashcards yet.</p>}
      <ul className="cards">
        {cards?.map((c) => (
          <li key={c.id}>
            <span>
              <b>{c.front}</b>
              {c.back}
            </span>
            <button className="round" aria-label={`Edit card: ${c.front}`} onClick={() => setEditing(c)}>
              <Icon name="edit" />
            </button>
            <button className="round" aria-label={`Delete card: ${c.front}`} onClick={() => void removeCard(c)}>
              <Icon name="trash" />
            </button>
          </li>
        ))}
      </ul>
      {editing && <CardDialog card={editing} close={() => setEditing(undefined)} />}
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
