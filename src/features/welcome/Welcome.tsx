import { HeroArt } from '../../ui/Art'
import { comeIn } from './control'
import { Name } from './Name'

/** The front door, for someone new: the name in clay, the otter, and one button. */
export const Welcome = () => (
  <main className="welcome">
    <Name as="h1" />
    <p>Turn your files into notes, quizzes and flashcards.</p>
    <HeroArt />
    <button className="go" onClick={comeIn}>
      Welcome, come in
    </button>
  </main>
)
