import { registerSW } from 'virtual:pwa-register'
import { store } from './store'

export type Offline = 'saving' | 'ready' | 'failed'

const offline = store<Offline>('saving')
const update = store(false)
export const useOffline = offline.use
export const useUpdateReady = update.use

const reload = registerSW({
  onRegisterError: () => offline.set('failed'),
  onNeedRefresh: () => update.set(true),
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
