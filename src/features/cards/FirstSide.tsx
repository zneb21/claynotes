import { cardFirst } from '../../app/prefs'

/** Chooses which side of every card is shown first. Kept for next time. */
export function FirstSide({ changed }: { changed?: () => void }) {
  const first = cardFirst.use()
  return (
    <div className="seg first-side" role="group" aria-label="Show first">
      {(['term', 'definition'] as const).map((side) => (
        <button
          key={side}
          aria-pressed={first === side}
          onClick={() => {
            cardFirst.set(side)
            changed?.()
          }}
        >
          {side === 'term' ? 'Term first' : 'Definition first'}
        </button>
      ))}
    </div>
  )
}
