import type { ReactNode } from 'react'
import { CheerArt } from './Art'

export const Empty = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <section className="empty">
    <div className="hero pinkish">
      <div className="say">
        <h1>{title}</h1>
        <p>{text}</p>
        {children}
      </div>
      <CheerArt />
    </div>
  </section>
)
