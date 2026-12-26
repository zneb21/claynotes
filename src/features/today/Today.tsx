import { useLiveQuery } from 'dexie-react-hooks'
import { useOffline, type Offline } from '../../app/offline'
import { listCategories } from '../../data/categories'
import { HeroArt } from '../../ui/Art'
import { GridLoading, SubjectGrid } from '../library/SubjectGrid'

const status: Record<Offline, [string, string]> = {
  saving: ['Saving for offline', 'Keep the app open for a moment.'],
  ready: ['Ready offline', 'Everything you add stays on this device.'],
  failed: ['Needs internet', 'This browser could not save the app. Try opening it in Safari or Chrome.'],
}

export function Today({ add }: { add: () => void }) {
  const subjects = useLiveQuery(listCategories)
  const [title, detail] = status[useOffline()]
  const count = subjects?.length ?? 0
  return (
    <section className="board">
      <div className="hero" aria-busy={!subjects}>
        <div className="say">
          {!subjects ? null : count ? (
            <>
              <p className="kick">Your library</p>
              <h1>
                {count}&nbsp;{count === 1 ? 'subject' : 'subjects'} ready
              </h1>
              <p>Reviews will start here once your files are in.</p>
              <a className="go" href="#/library">
                Open library
              </a>
            </>
          ) : (
            <>
              <p className="kick">Welcome to Claynotes</p>
              <h1>Start with a subject</h1>
              <p>Make one for each class you want to review.</p>
              <button className="go" onClick={add}>
                New subject
              </button>
            </>
          )}
        </div>
        <HeroArt count={count} />
      </div>
      <div className="ink">
        <p className="kick">This device</p>
        <p className="big">{title}</p>
        <p>{detail}</p>
      </div>
      <div className="panel first">
        <h2>Work on these first</h2>
        <p className="lead">Topics you miss in quizzes will wait here, weakest first.</p>
      </div>
      {count !== 0 && (
        <div className="subs">
          <h2>Subjects</h2>
          <SubjectGrid subjects={subjects ?? []} />
        </div>
      )}
      {!subjects && (
        <div className="subs">
          <GridLoading />
        </div>
      )}
    </section>
  )
}
