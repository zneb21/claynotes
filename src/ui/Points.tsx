import type { KeyPoint } from '../core/keyPoints'
import { Marked } from './Marked'

/** Short points that can be read at a glance. A named point starts with its term. */
export const Points = ({ points, terms = [] }: { points: KeyPoint[]; terms?: string[] }) => (
  <ul className="points">
    {points.map(({ term, text }, i) => (
      <li key={i}>
        {term && <b>{term}</b>}
        <span>
          <Marked text={text} terms={terms} />
        </span>
      </li>
    ))}
  </ul>
)
