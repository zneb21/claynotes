import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const sizes = [
  [1180, 820],
  [820, 1180],
  [390, 844],
  [844, 390],
] as const

for (const theme of ['otter', 'handmade'])
  for (const mode of ['light', 'dark'])
    test(`the welcome screen fits and reads well in ${mode} ${theme}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.addInitScript(
        ([t, m]) => {
          localStorage.setItem('claynotes-theme', t!)
          localStorage.setItem('claynotes-mode', JSON.stringify(m))
        },
        [theme, mode],
      )
      await page.goto('./')
      const button = page.getByRole('button', { name: 'Welcome, come in' })
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await expect(button).toBeInViewport({ ratio: 1 })
        await expect(page.getByRole('heading', { name: 'Claynotes' })).toBeInViewport({ ratio: 1 })
        expect(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0])
        if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/welcome-${theme}-${mode}-${width}.png` })
      }
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([])
    })

test('the welcome screen opens the app once, and links go straight in', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.getByRole('button', { name: 'Welcome, come in' }).click()
  await expect(page.getByRole('heading', { name: 'Start with a file' })).toBeVisible()
  await expect(page.getByRole('main')).toBeFocused()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Start with a file' })).toBeVisible()
  const again = await context.newPage()
  await again.goto('./#/library')
  await expect(again.getByRole('navigation')).toBeVisible()
  const fresh = await context.newPage()
  await fresh.goto('./')
  await expect(fresh.getByRole('button', { name: 'Welcome, come in' })).toBeVisible()
})
