import { useLiveQuery } from 'dexie-react-hooks'
import { getSubjectFacts } from '../../data/study'
import type { Category } from '../../data/db'

const day = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** What a subject holds and how well it is going. */
export function SubjectFacts({ subject }: { subject: Category }) {
  const f = useLiveQuery(() => getSubjectFacts(subject.id), [subject.id])
  const facts: [string, string, string][] = f
    ? [
        [String(f.files), f.files === 1 ? 'file' : 'files', f.pages ? `${f.pages} pages or sections` : 'Nothing read yet'],
        [String(f.notes), f.notes === 1 ? 'note' : 'notes', `${f.questions} quiz questions`],
        [String(f.cards), f.cards === 1 ? 'flashcard' : 'flashcards', f.due ? `${f.due} to review now` : 'None to review now'],
        [f.answered ? `${Math.round((f.right / f.answered) * 100)}%` : '–', 'right in quizzes', f.answered ? `${f.right} of ${f.answered} answers` : 'No quizzes yet'],
        [f.topics ? `${f.finished}/${f.topics}` : '–', 'topics finished', f.topics ? 'Right on 3 different days' : 'No topics yet'],
      ]
    : []
  return (
    <section className="panel about" aria-label={`About ${subject.name}`}>
      <ul>
        {facts.map(([n, label, more]) => (
          <li key={label}>
            <strong>{n}</strong>
            <b>{label}</b>
            <span>{more}</span>
          </li>
        ))}
      </ul>
      <p className="hint">
        Made {day(subject.createdAt)}
        {f?.last ? `. Last file added ${day(f.last)}` : ''}
      </p>
    </section>
  )
}
