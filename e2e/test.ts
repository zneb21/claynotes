import { test as base } from '@playwright/test'

export * from '@playwright/test'

/** Goes straight into the app. The welcome screen has its own test. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.addInitScript(() => {
      try {
        sessionStorage.setItem('claynotes-welcomed', 'yes')
      } catch {
        // Blank pages have no storage
      }
    })
    await provide(context)
  },
})
