import { addFiles } from '../../app/intake'
import { toast } from '../../app/toast'
import type { Category } from '../../data/db'
import { plural } from './labels'

/** Adds files straight into a subject and says how it went. */
export async function addTo(subject: Pick<Category, 'id' | 'name'>, files: File[]) {
  if (!files.length) return
  const { added, problems } = await addFiles(files, subject.id)
  toast(problems[0] ?? `Added ${plural(added.length, 'file')} to ${subject.name}`)
}
