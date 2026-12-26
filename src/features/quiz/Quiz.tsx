import { Empty } from '../../ui/Empty'

export const Quiz = () => (
  <Empty title="No quizzes yet" text="Quizzes are made from your files. Set up your subjects first, so each quiz has a home.">
    <a className="go" href="#/library">
      Open library
    </a>
  </Empty>
)
