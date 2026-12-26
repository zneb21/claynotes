import { test as base } from '@playwright/test'

export * from '@playwright/test'

/** Goes straight into the app. The welcome and loading screens have their own tests. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.addInitScript(() => {
      try {
        localStorage.setItem('claynotes-welcomed', 'yes')
        sessionStorage.setItem('claynotes-open', 'yes')
      } catch {
        // Blank pages have no storage
      }
    })
    await provide(context)
  },
})
