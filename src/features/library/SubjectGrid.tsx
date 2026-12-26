import { useState, type DragEvent } from 'react'
import { addFiles } from '../../app/intake'
import { toast } from '../../app/toast'
import { moveCategory } from '../../data/categories'
import type { Category, Doc } from '../../data/db'
import { Icon } from '../../ui/Icon'
import { SubjectArt } from '../../ui/Art'
import { DRAG_TYPE } from './FileList'
import { plural } from './labels'
import { moveTo } from './MoveDialog'

export function SubjectGrid({ subjects, files, moving = false }: { subjects: Category[]; files: Doc[]; moving?: boolean }) {
  const [over, setOver] = useState('')
  const count = (id: string) => files.filter((f) => f.categoryId === id).length

  async function drop(e: DragEvent, subject: Category) {
    e.preventDefault()
    setOver('')
    const moved = e.dataTransfer.getData(DRAG_TYPE)
    if (moved) {
      const ids = JSON.parse(moved) as string[]
      return moveTo(files.filter((f) => ids.includes(f.id)), subject.id, subject.name)
    }
    const dropped = [...e.dataTransfer.files]
    if (!dropped.length) return
    const { added, problems } = await addFiles(dropped, subject.id)
    toast(problems[0] ?? `Added ${plural(added.length, 'file')} to ${subject.name}`)
  }

  return (
    <ul className="subjects">
      {subjects.map((s, i) => (
        <li key={s.id}>
          <a
            href={`#/library/${s.id}`}
            className={s.color}
            data-over={over === s.id || undefined}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(s.id)
            }}
            onDragLeave={() => setOver('')}
            onDrop={(e) => void drop(e, s)}
          >
            <SubjectArt picture={s.picture} />
            <b>{s.name}</b>
            <span>{count(s.id) ? plural(count(s.id), 'file') : 'No files yet'}</span>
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
