import type { Card } from '../../data/db'
import { CardPicture } from './CardPicture'

/**
 * Tap anywhere on the card to turn it over. The buttons below do the same for a keyboard or a screen reader,
 * so the card itself does not need to be one.
 */
export function FlipCard({ card, open, flip }: { card: Card; open: boolean; flip: () => void }) {
  const long = card.front.length > 110 ? 'longer' : ''
  return (
    <div
      className="flip"
      data-picture={card.pictureId ? '' : undefined}
      data-open={open || undefined}
      onClick={() => {
        if (!getSelection()?.toString()) flip()
      }}
    >
      <div className="ask face-front" aria-hidden={open}>
        {card.topic && <p className="kick">{card.topic}</p>}
        <h1 className={long}>{card.pictureId ? 'What is under the question mark?' : card.front}</h1>
        {card.pictureId && <CardPicture id={card.pictureId} asked={card.cover ?? 0} open={false} />}
        <span className="turn">Tap the card to turn it</span>
      </div>
      <div className="ask sky face-back" aria-hidden={!open}>
        <h1 className="asked">{card.front}</h1>
        {card.pictureId && <CardPicture id={card.pictureId} asked={card.cover ?? 0} open />}
        <p className="flash-back">{card.back}</p>
      </div>
    </div>
  )
}
