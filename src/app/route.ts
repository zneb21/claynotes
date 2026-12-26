import { useSyncExternalStore } from 'react'

export const screens = ['today', 'library', 'quiz', 'progress', 'settings'] as const
/** Screens that open from another one, so they are not in the sidebar. */
export const inner = ['file', 'cards', 'results', 'search', 'mistakes', 'guide', 'match', 'map', 'print'] as const
export type Screen = (typeof screens)[number] | (typeof inner)[number]
export type Route = { screen: Screen; id?: string; part?: string }

/** Addresses look like #/library/some-id, which works on static hosting and offline. */
export function parseRoute(hash: string): Route {
  const [screen, id, part] = hash.replace(/^#\/?/, '').split('/')
  const known = [...screens, ...inner].find((s) => s === screen)
  return known ? { screen: known, ...(id && { id }), ...(part && { part }) } : { screen: 'today' }
}

const subscribe = (fn: () => void) => {
  addEventListener('hashchange', fn)
  return () => removeEventListener('hashchange', fn)
}

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => location.hash))
export const go = (path: string) => void (location.hash = `/${path}`)
