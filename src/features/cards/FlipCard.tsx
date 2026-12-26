import { cardFirst } from '../../app/prefs'
import { hideTerm, sidesOf } from '../../core/sides'
import type { Card } from '../../data/db'
import { CardPicture } from './CardPicture'

const size = (text: string) => (text.length > 220 ? 'longer longest' : text.length > 110 ? 'longer' : '')

/**
 * Tap anywhere on the card to turn it over. The buttons below do the same for a keyboard or a screen reader,
 * so the card itself does not need to be one.
 */
export function FlipCard({ card, open, flip }: { card: Card; open: boolean; flip: () => void }) {
  const { term, front, hint, back } = sidesOf(card)
  const swapped = cardFirst.use() === 'definition' && term
  const first = swapped ? hideTerm(back, front) : front
  // A topic named after the term would give the answer away.
  const topic = term && hideTerm(card.topic, front) !== card.topic ? '' : card.topic
  const tag = hint && <span className="side-hint">{hint}</span>
  return (
    <div
      className="flip"
      data-picture={card.pictureId ? '' : undefined}
      data-term={term || undefined}
      data-open={open || undefined}
      onClick={() => {
        if (!getSelection()?.toString()) flip()
      }}
    >
      <div className="ask face-front" aria-hidden={open}>
        {topic && <p className="kick">{topic}</p>}
        <div className="card-body">
          <h1 className={size(first)}>{card.pictureId ? 'What is under the question mark?' : first}</h1>
          {!swapped && tag}
          {card.pictureId && <CardPicture id={card.pictureId} asked={card.cover ?? 0} open={false} />}
        </div>
        <span className="turn">Tap the card to turn it</span>
      </div>
      <div className="ask sky face-back" aria-hidden={!open}>
        <div className="card-body">
          <h1 className="asked">{swapped ? back : front}</h1>
          {card.pictureId && <CardPicture id={card.pictureId} asked={card.cover ?? 0} open />}
          <p className={`flash-back ${size(swapped ? front : back)}`}>{swapped ? front : back}</p>
          {swapped && tag}
        </div>
      </div>
    </div>
  )
}
