import { flushSync } from 'react-dom'
import { store } from '../../app/store'
import { dropOldTour, greet, wasGreeted } from '../tour/control'

const KNOWN = 'claynotes-welcomed'
const OPEN = 'claynotes-open'

/**
 * What stands in front of the app: the welcome for someone new, or a short loading screen each time the app
 * is opened after that. A reload, an update or a link to a certain screen goes straight in.
 */
function start(): 'welcome' | 'loading' | '' {
  try {
    const opened = !sessionStorage.getItem(OPEN)
    sessionStorage.setItem(OPEN, 'yes')
    if (opened) dropOldTour()
    if (/^#\/./.test(location.hash)) return ''
    if (!localStorage.getItem(KNOWN) && !wasGreeted()) return 'welcome'
    return opened ? 'loading' : ''
  } catch {
    return '' // storage can be blocked, and then this would come back on every reload
  }
}

export const front = store(start())

export const loaded = () => front.set('')

export function comeIn() {
  localStorage.setItem(KNOWN, 'yes')
  const open = () => flushSync(() => {
    front.set('')
    greet()
  })
  if ('startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(open)
  else open()
}
