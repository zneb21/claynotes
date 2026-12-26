import type { ReactNode } from 'react'
import { useSurface } from './color'
import { Mascot, Piece, type Pose } from './Mascot'

type StageProps = { title: string; kick?: string; text?: ReactNode; pose: Pose; tone?: string; children?: ReactNode }

/** The top of a screen: what it is, what to do, and the theme's character standing on it. */
export function Stage({ title, kick, text, pose, tone = 'sky', children }: StageProps) {
  const surface = useSurface(tone)
  return (
    <header className={`stage ${surface.className}`} style={surface.style}>
      <div className="stage-say">
        {kick && <p className="kick">{kick}</p>}
        <h1>{title}</h1>
        {text && <p>{text}</p>}
        {children && <div className="row">{children}</div>}
      </div>
      <Mascot pose={pose} />
    </header>
  )
}

/** A panel heading with its own clay piece. */
export const Head = ({ icon, title, id, children }: { icon: string; title: string; id?: string; children?: ReactNode }) => (
  <div className="head">
    <span className="coin">
      <Piece name={icon} />
    </span>
    <h2 id={id}>{title}</h2>
    {children}
  </div>
)

/** A score drawn as a ring of clay. */
export const Ring = ({ value, children }: { value: number; children?: ReactNode }) => (
  <span className="ring">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="48" />
      {value > 0 && <circle className="fill" cx="60" cy="60" r="48" pathLength="100" strokeDasharray={`${value} 100`} />}
    </svg>
    <b>{children ?? `${value}%`}</b>
  </span>
)
