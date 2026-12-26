import { addCategory, listCategories } from '../data/categories'
import { sample } from '../sample/sample'
import { addFiles } from './intake'
import { go } from './route'
import { toast } from './toast'

/** Adds a ready-made subject, so the app can be tried without your own files. It is deleted like any other. */
export async function trySample() {
  try {
    const existing = (await listCategories()).find((c) => c.name === sample.subject)
    const id = existing?.id ?? (await addCategory({ name: sample.subject, color: 'sky', picture: 'papers' }))
    if (!existing) await addFiles(sample.files.map((f) => new File([f.text], `${f.name}.md`, { type: 'text/markdown' })), id)
    go(`library/${id}`)
  } catch {
    toast('The sample could not be added. Try again.')
  }
}
