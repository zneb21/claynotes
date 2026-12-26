import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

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

const opening = (page: Page) => page.getByRole('status', { name: 'Opening Claynotes' })

test('only someone new is welcomed, and after that the app just loads', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.getByRole('button', { name: 'Welcome, come in' }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Got it' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Start with a file' })).toBeVisible()
  await expect(opening(page)).toHaveCount(0)
  // A link goes straight in.
  const link = await context.newPage()
  await link.goto('./#/library')
  await expect(link.getByRole('navigation')).toBeVisible()
  await expect(opening(link)).toHaveCount(0)
  const again = await context.newPage()
  await again.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('.loading')) document.documentElement.dataset.loaded = 'yes'
    }).observe(document, { childList: true, subtree: true })
  })
  await again.goto('./')
  await expect(again.getByRole('heading', { name: 'Start with a file' })).toBeVisible()
  await expect(again.locator('html[data-loaded]')).toBeAttached()
  await expect(opening(again)).toHaveCount(0)
  await expect(again.getByRole('button', { name: 'Welcome, come in' })).toHaveCount(0)
  await expect(card(again)).toHaveCount(0)
})

test('a tour left halfway does not come back when the app is opened again', async ({ page, context }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Welcome, come in' }).click()
  await card(page).getByRole('button', { name: 'Show me around' }).click()
  await expect(card(page).getByRole('heading', { name: 'Install Claynotes first' })).toBeVisible()
  const again = await context.newPage()
  await page.close()
  await again.goto('./')
  await expect(again.getByRole('heading', { name: 'Start with a file' })).toBeVisible()
  await expect(card(again)).toHaveCount(0)
  // It is still there for anyone who wants it.
  await again.locator('.show-around').click()
  await expect(card(again)).toBeVisible()
})

for (const theme of ['otter', 'handmade'])
  for (const mode of ['light', 'dark'])
    test(`the loading screen fits in ${mode} ${theme}`, async ({ page }) => {
      await page.clock.install()
      await page.clock.pauseAt(Date.now() + 1000)
      await page.addInitScript(
        ([t, m]) => {
          localStorage.setItem('claynotes-theme', t!)
          localStorage.setItem('claynotes-mode', JSON.stringify(m))
          localStorage.setItem('claynotes-welcomed', 'yes')
        },
        [theme, mode],
      )
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('./')
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await expect(page.locator('.loading .clay-name')).toBeInViewport({ ratio: 1 })
        await expect(page.locator('.loading .mascot')).toBeInViewport({ ratio: 1 })
        await expect(page.getByRole('navigation')).toHaveCount(0)
        if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/loading-${theme}-${mode}-${width}.png` })
      }
      await page.clock.runFor(1500)
      await expect(opening(page)).toHaveCount(0)
      await expect(page.getByRole('navigation')).toBeVisible()
    })

const card = (page: Page) => page.getByRole('dialog', { name: 'Guided tour' })
const shot = async (page: Page, name: string) => {
  if (!process.env.TOOL_SHOTS) return
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${process.env.TOOL_SHOTS}/${name}.png` })
}

for (const [theme, width, height] of [
  ['otter', 1180, 820],
  ['handmade', 390, 844],
] as const)
  test(`someone new is offered the tour once, and can skip it, in ${theme} at ${width}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height })
    // Colours are measured once the card has settled, not while it fades in.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript((t) => localStorage.setItem('claynotes-theme', t), theme)
    await page.goto('./')
    await page.getByRole('button', { name: 'Welcome, come in' }).click()
    await expect(card(page).getByRole('heading', { name: 'Nice to meet you!' })).toBeVisible()
    await shot(page, `hello-${width}`)
    expect((await new AxeBuilder({ page }).include('.tour-card').analyze()).violations).toEqual([])
    await card(page).getByRole('button', { name: 'Skip for now' }).click()
    await expect(card(page)).toContainText('Tap Show me around when you want the tour')
    await shot(page, `later-${width}`)
    // The light is on the button it talks about.
    const [light, button] = await Promise.all([page.locator('.tour-light').boundingBox(), page.locator('.show-around').boundingBox()])
    expect(Math.abs(light!.x + light!.width / 2 - button!.x - button!.width / 2)).toBeLessThan(12)
    await card(page).getByRole('button', { name: 'Got it' }).click()
    await expect(card(page)).toHaveCount(0)
    const next = await context.newPage()
    await next.goto('./')
    await expect(next.getByRole('heading', { name: 'Start with a file' })).toBeVisible()
    await expect(card(next)).toHaveCount(0)
  })

test('the hello leads into the tour, starting with how to install', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Welcome, come in' }).click()
  await card(page).getByRole('button', { name: 'Show me around' }).click()
  await expect(card(page).getByRole('heading', { name: 'Install Claynotes first' })).toBeVisible()
  await shot(page, 'install')
  await card(page).getByRole('button', { name: 'Next' }).click()
  await expect(card(page).getByRole('heading', { name: 'Tap Add' })).toBeVisible()
})
