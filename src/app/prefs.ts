import { store } from './store'

/** A small setting kept on this device only. */
function pref<T extends string | number | boolean>(key: string, initial: T) {
  const saved = localStorage.getItem(`claynotes-${key}`)
  const s = store<T>(saved === null ? initial : (JSON.parse(saved) as T))
  return {
    ...s,
    set(next: T) {
      localStorage.setItem(`claynotes-${key}`, JSON.stringify(next))
      s.set(next)
    },
  }
}

export const autoSort = pref<boolean>('auto-sort', true)
/** When the last backup was saved, or 0. */
export const lastBackup = pref<number>('last-backup', 0)
/** Hides the weekly backup reminder until this time. */
export const backupLater = pref<number>('backup-later', 0)
