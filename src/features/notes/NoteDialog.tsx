import { toast } from '../../app/toast'
import type { Note } from '../../data/db'
import { deleteItem, editItem } from '../../data/study'
import { EditDialog } from '../../ui/EditDialog'

export const NoteDialog = ({ note, close }: { note: Note; close: () => void }) => (
  <EditDialog
    title="Edit note"
    close={close}
    fields={[
      { name: 'question', label: 'Question', value: note.question, rows: 2 },
      { name: 'answer', label: 'Answer', value: note.answer, rows: 5 },
    ]}
    save={(v) => editItem('notes', note.id, v)}
    remove={{ label: 'Delete note', run: async () => toast('Deleted note', await deleteItem('notes', note.id)) }}
  />
)
