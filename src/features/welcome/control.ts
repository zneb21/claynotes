import { flushSync } from 'react-dom'
import { store } from '../../app/store'
import { greet } from '../tour/control'

const KEY = 'claynotes-welcomed'

/** Shown once each time the app is opened. A reload, an update or a link to a certain screen goes straight in. */
function first() {
  try {
    return !/^#\/./.test(location.hash) && !sessionStorage.getItem(KEY)
  } catch {
    return false // storage can be blocked, and then this would come back on every reload
  }
}

export const welcome = store(first())

export function comeIn() {
  sessionStorage.setItem(KEY, 'yes')
  const open = () => flushSync(() => {
    welcome.set(false)
    greet()
  })
  if ('startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(open)
  else open()
}
