import { addCategory, listCategories } from '../data/categories'
import { sample } from '../sample/sample'
import { addFiles } from './intake'
import { go } from './route'
import { toast } from './toast'

/** Adds a ready-made subject unless it is already there. */
export async function addSample() {
  const existing = (await listCategories()).find((c) => c.name === sample.subject)
  const id = existing?.id ?? (await addCategory({ name: sample.subject, color: 'sky', picture: 'papers' }))
  if (!existing) await addFiles(sample.files.map((f) => new File([f.text], `${f.name}.md`, { type: 'text/markdown' })), id)
  return { id, made: !existing }
}

/** Lets the app be tried without your own files. The sample is deleted like any other subject. */
export async function trySample() {
  try {
    const { id } = await addSample()
    go(`library/${id}`)
  } catch {
    toast('The sample could not be added. Try again.')
  }
}
