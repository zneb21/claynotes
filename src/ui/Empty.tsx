import type { ReactNode } from 'react'
import { Mascot, type Pose } from './Mascot'

export const Empty = ({ title, text, pose = 'oops', children }: { title: string; text: string; pose?: Pose; children: ReactNode }) => (
  <section className="empty">
    <div className="hero sand">
      <div className="say">
        <h1>{title}</h1>
        <p>{text}</p>
        {children}
      </div>
      <Mascot pose={pose} />
    </div>
  </section>
)
