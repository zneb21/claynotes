import { useEffect, useRef } from 'react'
import sprite from '../ui/sprite.svg?raw'
import { Icon, type IconName } from '../ui/Icon'
import { FilePage } from '../features/library/FilePage'
import { AddDialog } from '../features/library/AddDialog'
import { Library } from '../features/library/Library'
import { SubjectPage } from '../features/library/SubjectPage'
import { Progress } from '../features/progress/Progress'
import { Quiz } from '../features/quiz/Quiz'
import { Settings } from '../features/settings/Settings'
import { Today } from '../features/today/Today'
import { adding } from './adding'
import { screens, useRoute, type Screen } from './route'
import { Toast } from './toast'

const names: Record<Screen, string> = {
  today: 'Today',
  library: 'Library',
  quiz: 'Quiz',
  progress: 'Progress',
  settings: 'Settings',
  file: 'File',
}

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
    <div className="app">
      <div className="sprite" dangerouslySetInnerHTML={{ __html: sprite }} />
      <nav aria-label="Main">
        {screens.map((s) => (
          <a key={s} href={`#/${s}`} aria-current={s === screen || (screen === 'file' && s === 'library') ? 'page' : undefined}>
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
        {screen === 'file' && <FilePage key={id} id={id ?? ''} part={Number(part) || 1} />}
        {screen === 'quiz' && <Quiz />}
        {screen === 'progress' && <Progress />}
        {screen === 'settings' && <Settings />}
      </main>
      {add && <AddDialog to={add.to} close={() => adding.set(null)} />}
      <Toast />
    </div>
  )
}
