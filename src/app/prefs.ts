import { store } from './store'

export type Mode = 'auto' | 'light' | 'dark'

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

/** Light unless changed to dark, or to whatever the device is set to. */
export const mode = pref<Mode>('mode', 'light')
export const autoSort = pref<boolean>('auto-sort', true)
/** When the last backup was saved, or 0. */
export const lastBackup = pref<number>('last-backup', 0)
/** Hides the weekly backup reminder until this time. */
export const backupLater = pref<number>('backup-later', 0)
/** The model that writes notes on this device, or empty when none is downloaded. */
export const aiModel = pref<string>('ai-model', '')
/** Rewrites notes with the model as soon as a file is added. */
export const aiAuto = pref<boolean>('ai-auto', true)
/** The language spoken in recordings. */
export const speechLanguage = pref<string>('speech-language', 'en')
/** The side of a flashcard that is shown before it is turned. */
export const cardFirst = pref<'term' | 'definition'>('card-first', 'term')

/** How printed reviewers look, and who they are for. */
export const printDesign = pref<'otter' | 'simple'>('print-design', 'otter')
export const printPaper = pref<'a4' | 'short' | 'long' | 'b5'>('print-paper', 'a4')
export const printText = pref<'small' | 'medium' | 'large'>('print-text', 'medium')
export const printLength = pref<1 | 2 | 3>('print-length', 2)
export const printName = pref<string>('print-name', '')
export const printCourse = pref<string>('print-course', '')
