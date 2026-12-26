import { addCategory, listCategories } from '../data/categories'
import { colors } from '../data/db'

/** Pictures for the subjects auto-detect can name. */
const looks: Record<string, string> = {
  Biology: 'plant', Chemistry: 'flask', Physics: 'atom', Mathematics: 'math-operations', Statistics: 'chart-bar', Economics: 'coins', Accounting: 'calculator',
  Business: 'briefcase', 'Computer Science': 'computer', Engineering: 'gear', History: 'castle-turret', Geography: 'globe-hemisphere-east', Psychology: 'brain',
  Philosophy: 'lightbulb', Nursing: 'first-aid-kit', Anatomy: 'heartbeat', Law: 'scales', Literature: 'book-open', Religion: 'church', Music: 'music-notes',
  Art: 'palette', Filipino: 'feather', 'Araling Panlipunan': 'map-trifold',
}

/** Finds the subject with this name, or makes it with a fitting picture. */
export async function subjectNamed(name: string): Promise<{ id: string; made: boolean }> {
  const subjects = await listCategories()
  const existing = subjects.find((s) => s.name.toLowerCase() === name.toLowerCase())
  if (existing) return { id: existing.id, made: false }
  return { id: await addCategory({ name, color: colors[subjects.length % colors.length]!, picture: looks[name] ?? 'papers' }), made: true }
}
