import { store } from './store'

/** Opens the Add dialog from anywhere. `to` is the subject to add into, or empty to sort automatically. */
export const adding = store<{ to: string } | null>(null)
