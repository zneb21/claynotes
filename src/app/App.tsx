import { useEffect, useRef } from 'react'
import sprite from '../ui/sprite.svg?raw'
import { Icon } from '../ui/Icon'
import { Piece } from '../ui/Mascot'
import { Guide } from '../features/guide/Guide'
import { FilePage } from '../features/library/FilePage'
import { AddDialog } from '../features/library/AddDialog'
import { Library } from '../features/library/Library'
import { SubjectPage } from '../features/library/SubjectPage'
import { TopicMap } from '../features/map/TopicMap'
import { Match } from '../features/match/Match'
import { Mistakes } from '../features/mistakes/Mistakes'
import { Progress } from '../features/progress/Progress'
import { Print } from '../features/print/Print'
import { PickReview } from '../features/cards/PickReview'
import { Review } from '../features/cards/Review'
import { Quiz } from '../features/quiz/Quiz'
import { QuizRun } from '../features/quiz/QuizRun'
import { Results } from '../features/quiz/Results'
import { Search } from '../features/search/Search'
import { Settings } from '../features/settings/Settings'
import { Tour } from '../features/tour/Tour'
import { Today } from '../features/today/Today'
import { front } from '../features/welcome/control'
import { Loading } from '../features/welcome/Loading'
import { Welcome } from '../features/welcome/Welcome'
import { adding } from './adding'
import { applyUpdate, useUpdateReady } from './offline'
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
  guide: 'How to use Claynotes',
  match: 'Match game',
  map: 'Topic map',
  print: 'Printable reviewer',
}

const pieces: Record<(typeof screens)[number], string> = { today: 'house', library: 'book-open', quiz: 'question', progress: 'chart-bar', settings: 'gear' }

/** Which sidebar item stays lit on a screen that is not in the sidebar. */
const parent: Partial<Record<Screen, Screen>> = { file: 'library', cards: 'library', results: 'quiz', search: 'library', mistakes: 'today', guide: 'settings', match: 'library', map: 'library', print: 'library' }

export function App() {
  const { screen, id, part } = useRoute()
  const add = adding.use()
  const newer = useUpdateReady()
  const ahead = front.use()
  const greeting = ahead === 'welcome'
  const main = useRef<HTMLElement>(null)
  const opened = useRef(false)

  useEffect(() => {
    document.title = `${names[screen]} · Claynotes`
    if (opened.current) {
      scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    }
    opened.current = true
  }, [screen, id, greeting])

  if (greeting)
    return (
      <div className="app">
        <div className="sprite" dangerouslySetInnerHTML={{ __html: sprite }} />
        <Welcome />
      </div>
    )

  return (
    <div className="app" data-screen={id === 'run' || screen === 'match' || (screen === 'cards' && id) ? 'focus' : undefined}>
      <div className="sprite" dangerouslySetInnerHTML={{ __html: sprite }} />
      <nav aria-label="Main">
        {screens.map((s) => (
          <a key={s} href={`#/${s}`} aria-current={s === screen || s === parent[screen] ? 'page' : undefined}>
            <i>
              <Piece name={pieces[s]} />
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
      {newer && (
        <div className="newer" role="status">
          <span>A new version of Claynotes is ready.</span>
          <button className="txt" onClick={applyUpdate}>
            Update now
          </button>
        </div>
      )}
      <main ref={main} tabIndex={-1}>
        {screen === 'today' && <Today />}
        {screen === 'library' && (id ? <SubjectPage key={id} id={id} /> : <Library />)}
        {screen === 'file' && <FilePage key={`${id}/${part}`} id={id ?? ''} part={Number(part) || 1} asked={!!part} />}
        {screen === 'quiz' && (id === 'run' ? <QuizRun /> : <Quiz />)}
        {screen === 'cards' && (id ? <Review key={id} id={id} /> : <PickReview />)}
        {screen === 'match' && <Match key={id} id={id ?? 'all'} />}
        {screen === 'map' && <TopicMap key={id} id={id ?? ''} />}
        {screen === 'print' && <Print key={id} from={id ?? ''} />}
        {screen === 'results' && <Results id={id ?? ''} />}
        {screen === 'search' && <Search />}
        {screen === 'mistakes' && <Mistakes />}
        {screen === 'guide' && <Guide step={Number(id) || 1} />}
        {screen === 'progress' && <Progress />}
        {screen === 'settings' && <Settings />}
      </main>
      {add && <AddDialog to={add.to} close={() => adding.set(null)} />}
      <TimerPill />
      <Toast />
      <Tour />
      {ahead === 'loading' && <Loading />}
    </div>
  )
}
