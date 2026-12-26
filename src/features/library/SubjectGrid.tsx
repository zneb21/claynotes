import { useState, type DragEvent } from 'react'
import { moveCategory } from '../../data/categories'
import type { Category, Doc } from '../../data/db'
import { Icon } from '../../ui/Icon'
import { SubjectArt } from '../../ui/Art'
import { useSurface } from '../../ui/color'
import { addTo } from './addTo'
import { DRAG_TYPE } from './FileList'
import { plural } from './labels'
import { moveTo } from './MoveDialog'

function Tile({ subject, files }: { subject: Category; files: Doc[] }) {
  const [over, setOver] = useState(false)
  const surface = useSurface(subject.color)
  const count = files.filter((f) => f.categoryId === subject.id).length

  async function drop(e: DragEvent) {
    e.preventDefault()
    setOver(false)
    const moved = e.dataTransfer.getData(DRAG_TYPE)
    if (moved) {
      const ids = JSON.parse(moved) as string[]
      return moveTo(files.filter((f) => ids.includes(f.id)), subject.id, subject.name)
    }
    await addTo(subject, [...e.dataTransfer.files])
  }

  return (
    <a
      href={`#/library/${subject.id}`}
      className={surface.className}
      style={surface.style}
      data-over={over || undefined}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => void drop(e)}
    >
      <SubjectArt subject={subject} />
      <b>{subject.name}</b>
      <span>{count ? plural(count, 'file') : 'No files yet'}</span>
    </a>
  )
}

export function SubjectGrid({ subjects, files, moving = false }: { subjects: Category[]; files: Doc[]; moving?: boolean }) {
  return (
    <ul className="subjects">
      {subjects.map((s, i) => (
        <li key={s.id}>
          <Tile subject={s} files={files} />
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
