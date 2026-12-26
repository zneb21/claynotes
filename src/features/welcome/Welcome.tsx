import type { CSSProperties } from 'react'
import { HeroArt } from '../../ui/Art'
import { comeIn } from './control'

/** The front door: the name in clay, the otter, and one button. */
export const Welcome = () => (
  <main className="welcome">
    <h1 aria-label="Claynotes">
      {[...'Claynotes'].map((letter, i) => (
        <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
          {letter}
        </span>
      ))}
    </h1>
    <p>Turn your files into notes, quizzes and flashcards.</p>
    <HeroArt />
    <button className="go" onClick={comeIn}>
      Welcome, come in
    </button>
  </main>
)
