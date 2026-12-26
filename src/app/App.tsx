import { useEffect, useRef, useState } from 'react'
import sprite from '../ui/sprite.svg?raw'
import { Icon, type IconName } from '../ui/Icon'
import { Library } from '../features/library/Library'
import { SubjectDialog } from '../features/library/SubjectDialog'
import { SubjectPage } from '../features/library/SubjectPage'
import { Progress } from '../features/progress/Progress'
import { Quiz } from '../features/quiz/Quiz'
import { Settings } from '../features/settings/Settings'
import { Today } from '../features/today/Today'
import { go, screens, useRoute, type Screen } from './route'
import { Toast } from './toast'

const names: Record<Screen, string> = {
  today: 'Today',
  library: 'Library',
  quiz: 'Quiz',
  progress: 'Progress',
  settings: 'Settings',
}

export function App() {
  const { screen, id } = useRoute()
  const [adding, setAdding] = useState(false)
  const main = useRef<HTMLElement>(null)
  const opened = useRef(false)
  const add = () => setAdding(true)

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
          <a key={s} href={`#/${s}`} aria-current={s === screen ? 'page' : undefined}>
            <i>
              <Icon name={s as IconName} />
            </i>
            {names[s]}
          </a>
        ))}
        <button className="plus" onClick={add}>
          <i>
            <Icon name="add" />
          </i>
          Add
        </button>
      </nav>
      <main ref={main} tabIndex={-1}>
        {screen === 'today' && <Today add={add} />}
        {screen === 'library' && (id ? <SubjectPage key={id} id={id} /> : <Library add={add} />)}
        {screen === 'quiz' && <Quiz />}
        {screen === 'progress' && <Progress />}
        {screen === 'settings' && <Settings />}
      </main>
      {adding && <SubjectDialog close={() => setAdding(false)} saved={(newId) => go(`library/${newId}`)} />}
      <Toast />
    </div>
  )
}
