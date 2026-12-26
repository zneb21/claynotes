import type { Category } from '../../data/db'
import { moveCategory } from '../../data/categories'
import { Icon } from '../../ui/Icon'
import { SubjectArt } from '../../ui/Art'

export function SubjectGrid({ subjects, moving = false }: { subjects: Category[]; moving?: boolean }) {
  return (
    <ul className="subjects">
      {subjects.map((s, i) => (
        <li key={s.id}>
          <a href={`#/library/${s.id}`} className={s.color}>
            <SubjectArt picture={s.picture} />
            <b>{s.name}</b>
            <span>No files yet</span>
          </a>
          {moving && (
            <div className="move">
              <button disabled={i === 0} aria-label={`Move ${s.name} earlier`} onClick={() => void moveCategory(s.id, -1)}>
                <Icon name="back" />
              </button>
              <button
                className="later"
                disabled={i === subjects.length - 1}
                aria-label={`Move ${s.name} later`}
                onClick={() => void moveCategory(s.id, 1)}
              >
                <Icon name="back" />
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

export const GridLoading = () => (
  <div className="subjects" role="status" aria-label="Loading subjects">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="ghost" />
    ))}
  </div>
)
