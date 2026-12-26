import { store } from './store'

export const themes = { clay: 'Paper and clay', handmade: 'Handmade', otter: 'Otter pond' } as const
export type Theme = keyof typeof themes
const KEY = 'claynotes-theme'

function saved(): Theme {
  try {
    const name = localStorage.getItem(KEY)
    return name && Object.hasOwn(themes, name) ? (name as Theme) : 'clay'
  } catch {
    return 'clay' // storage can be blocked
  }
}

const theme = store<Theme>(saved())
export const useTheme = theme.use

function apply() {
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

apply()
