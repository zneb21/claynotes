import { registerSW } from 'virtual:pwa-register'
import { store } from './store'

export type Offline = 'saving' | 'ready' | 'failed'

const offline = store<Offline>('saving')
const update = store(false)
export const useOffline = offline.use
export const useUpdateReady = update.use

let touched = false
for (const kind of ['pointerdown', 'keydown'] as const) addEventListener(kind, () => (touched = true), { once: true, capture: true })

const reload = registerSW({
  onRegisterError: () => offline.set('failed'),
  // A new version opens by itself while nobody is using the app yet. Otherwise it asks, so work is never interrupted.
  onNeedRefresh: () => (touched ? update.set(true) : void reload(true)),
  onRegisteredSW: (_, saved) => {
    // A Home Screen app can stay open for weeks, so it looks again each time you come back to it.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) void saved?.update().catch(() => undefined)
    })
  },
})
export const applyUpdate = () => void reload(true)

if (!navigator.serviceWorker) offline.set('failed')
else
  void navigator.serviceWorker.ready.then(() => {
    const done = () => offline.set('ready')
    // On a first visit the saved copy takes over this page a moment after it is ready.
    if (navigator.serviceWorker.controller) return done()
    navigator.serviceWorker.addEventListener('controllerchange', done, { once: true })
    // A forced reload skips the saved copy, so nothing would ever take over.
    setTimeout(done, 5000)
  })
