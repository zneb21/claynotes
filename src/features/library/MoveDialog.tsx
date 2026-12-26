import { useLiveQuery } from 'dexie-react-hooks'
import { toast } from '../../app/toast'
import { listCategories } from '../../data/categories'
import type { Doc } from '../../data/db'
import { moveDocuments } from '../../data/documents'
import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/Icon'
import { plural } from './labels'

export async function moveTo(files: Doc[], id: string, name: string) {
  const undo = await moveDocuments(files.map((f) => f.id), id)
  toast(`Moved ${files.length === 1 ? files[0]!.name : plural(files.length, 'file')} to ${name}`, undo)
}

export function MoveDialog({ files, close, moved }: { files: Doc[]; close: () => void; moved?: () => void }) {
  const subjects = useLiveQuery(listCategories) ?? []
  const here = files.every((f) => f.categoryId === files[0]!.categoryId) ? files[0]!.categoryId : undefined
  const places = [...subjects.map((s) => ({ id: s.id, name: s.name, color: s.color as string })), { id: '', name: 'Unsorted', color: 'none' }]
  return (
    <Dialog title={files.length === 1 ? `Move ${files[0]!.name}` : `Move ${plural(files.length, 'file')}`} close={close}>
      <ul className="places">
        {places.map((p) => (
          <li key={p.id}>
            <button
              disabled={p.id === here}
              onClick={() => {
                void moveTo(files, p.id, p.name)
                close()
                moved?.()
              }}
            >
              <i className={`dot ${p.color}`} />
              {p.name}
              {p.id === here && (
                <span>
                  <Icon name="check" />
                  Here now
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button className="go alt" onClick={close}>
          Cancel
        </button>
      </div>
    </Dialog>
  )
}
