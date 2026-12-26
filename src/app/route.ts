import { useSyncExternalStore } from 'react'

export const screens = ['today', 'library', 'quiz', 'progress', 'settings'] as const
export type Screen = (typeof screens)[number]
export type Route = { screen: Screen; id?: string }

/** Addresses look like #/library/some-id, which works on static hosting and offline. */
export function parseRoute(hash: string): Route {
  const [screen, id] = hash.replace(/^#\/?/, '').split('/')
  const known = screens.find((s) => s === screen)
  return known ? { screen: known, ...(id && { id }) } : { screen: 'today' }
}

const subscribe = (fn: () => void) => {
  addEventListener('hashchange', fn)
  return () => removeEventListener('hashchange', fn)
}

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => location.hash))
export const go = (path: string) => void (location.hash = `/${path}`)
