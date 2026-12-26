import { useEffect, useRef } from 'react'
import sprite from '../ui/sprite.svg?raw'
import { Icon, type IconName } from '../ui/Icon'
import { FilePage } from '../features/library/FilePage'
import { AddDialog } from '../features/library/AddDialog'
import { Library } from '../features/library/Library'
import { SubjectPage } from '../features/library/SubjectPage'
import { Mistakes } from '../features/mistakes/Mistakes'
import { Progress } from '../features/progress/Progress'
import { Review } from '../features/cards/Review'
import { Quiz } from '../features/quiz/Quiz'
import { QuizRun } from '../features/quiz/QuizRun'
import { Results } from '../features/quiz/Results'
import { Search } from '../features/search/Search'
import { Settings } from '../features/settings/Settings'
import { Today } from '../features/today/Today'
import { adding } from './adding'
import { screens, useRoute, type Screen } from './route'
import { TimerPill } from './timer'
import { Toast } from './toast'

const names: Record<Screen, string> = {
  today: 'Today',
  library: 'Library',
  quiz: 'Quiz',
  progress: 'Progress',
  settings: 'Settings',
  file: 'File',
  cards: 'Flashcards',
  results: 'Results',
  search: 'Search',
  mistakes: 'Mistakes',
}

/** Which sidebar item stays lit on a screen that is not in the sidebar. */
const parent: Partial<Record<Screen, Screen>> = { file: 'library', cards: 'today', results: 'quiz', search: 'library', mistakes: 'today' }

export function App() {
  const { screen, id, part } = useRoute()
  const add = adding.use()
  const main = useRef<HTMLElement>(null)
  const opened = useRef(false)

  useEffect(() => {
    document.title = `${names[screen]} · Claynotes`
    if (opened.current) {
      scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    }
    opened.current = true
  }, [screen, id])

  return (
    <div className="app" data-screen={id === 'run' || screen === 'cards' ? 'focus' : undefined}>
      <div className="sprite" dangerouslySetInnerHTML={{ __html: sprite }} />
      <nav aria-label="Main">
        {screens.map((s) => (
          <a key={s} href={`#/${s}`} aria-current={s === screen || s === parent[screen] ? 'page' : undefined}>
            <i>
              <Icon name={s as IconName} />
            </i>
            {names[s]}
          </a>
        ))}
        <button className="plus" onClick={() => adding.set({ to: screen === 'library' ? (id ?? '') : '' })}>
          <i>
            <Icon name="add" />
          </i>
          Add
        </button>
      </nav>
      <main ref={main} tabIndex={-1}>
        {screen === 'today' && <Today />}
        {screen === 'library' && (id ? <SubjectPage key={id} id={id} /> : <Library />)}
        {screen === 'file' && <FilePage key={`${id}/${part}`} id={id ?? ''} part={Number(part) || 1} asked={!!part} />}
        {screen === 'quiz' && (id === 'run' ? <QuizRun /> : <Quiz />)}
        {screen === 'cards' && <Review key={id} id={id ?? 'due'} />}
        {screen === 'results' && <Results id={id ?? ''} />}
        {screen === 'search' && <Search />}
        {screen === 'mistakes' && <Mistakes />}
        {screen === 'progress' && <Progress />}
        {screen === 'settings' && <Settings />}
      </main>
      {add && <AddDialog to={add.to} close={() => adding.set(null)} />}
      <TimerPill />
      <Toast />
    </div>
  )
}
