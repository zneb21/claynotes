import { useSyncExternalStore } from 'react'

/** A tiny shared value that components can read and re-render on. */
export function store<T>(value: T) {
  const listeners = new Set<() => void>()
  const get = () => value
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  }
  return {
    get,
    set(next: T) {
      value = next
      listeners.forEach((fn) => fn())
    },
    use: () => useSyncExternalStore(subscribe, get),
  }
}
