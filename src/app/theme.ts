import { mode, type Mode } from './prefs'
import { store } from './store'

export const themes = { otter: 'Otter pond', handmade: 'Handmade' } as const
export type Theme = keyof typeof themes
const KEY = 'claynotes-theme'

function saved(): Theme {
  try {
    const name = localStorage.getItem(KEY)
    return name && Object.hasOwn(themes, name) ? (name as Theme) : 'otter'
  } catch {
    return 'otter' // storage can be blocked
  }
}

const theme = store<Theme>(saved())
export const useTheme = theme.use

const night = matchMedia('(prefers-color-scheme: dark)')
const isDark = () => (mode.get() === 'auto' ? night.matches : mode.get() === 'dark')
const dark = store(isDark())
export const useDark = dark.use

function apply() {
  dark.set(isDark())
  document.documentElement.dataset.mode = dark.get() ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme.get()
  const page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim()
  if (page) document.querySelector('meta[name=theme-color]')?.setAttribute('content', page)
}

export function setTheme(next: Theme) {
  theme.set(next)
  apply()
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // The theme still applies until the app closes
  }
}

export function setMode(next: Mode) {
  mode.set(next)
  apply()
}

night.addEventListener('change', apply)
apply()
