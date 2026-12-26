import { expect, test, type Page } from '@playwright/test'

test.use({ hasTouch: true, reducedMotion: 'reduce' } as object)

/** Test browsers have no on-screen keyboard, so this shrinks the visible area the way an iPad does. */
async function fakeKeyboard(page: Page) {
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, scale: 1, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0 })
    Object.defineProperty(window, 'visualViewport', { value: view })
    Object.assign(window, {
      keyboard: (tall: number) => {
        view.height = innerHeight - tall
        view.dispatchEvent(new Event('resize'))
      },
    })
  })
}
const keyboard = (page: Page, tall: number) => page.evaluate((t) => (window as unknown as { keyboard: (t: number) => void }).keyboard(t), tall)
const bottom = async (page: Page, selector: string) => page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().bottom))

for (const theme of ['otter', 'handmade'])
  for (const [width, height, tall] of [
    [1180, 820, 422],
    [820, 1180, 400],
    [390, 844, 390],
  ] as const)
    test(`typing an answer keeps everything above the keyboard in ${theme} at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await fakeKeyboard(page)
      await page.goto('./')
      await page.evaluate((t) => {
        const question = { id: 'q', documentId: 'd', part: 1, type: 'blank', prompt: '_____, in contrast, finishes all problems of one kind before starting the next.', answer: 'Blocked practice', wrong: [], explanation: 'Blocked practice stays on one kind.' }
        localStorage.setItem('claynotes-theme', t)
        localStorage.setItem('claynotes-quiz', JSON.stringify({ title: 'Test', mode: 'practice', questions: [1, 2, 3, 4, 5].map((n) => ({ ...question, id: `q${n}` })), choices: [[], [], [], [], []], given: [], at: 0, startedAt: 1, endsAt: 0 }))
      }, theme)
      await page.goto('./#/quiz/run')
      await page.reload()
      const field = page.getByPlaceholder('Your answer')
      await field.focus()
      const sidebar = await page.getByRole('navigation', { name: 'Main' }).boundingBox()
      const line = height - tall
      // The field is already clear of the keyboard before it opens, so an iPad has nothing to push up.
      expect(await bottom(page, '.typed input')).toBeLessThan(line)

      await keyboard(page, tall)
      await expect(page.locator('html[data-keyboard]')).toBeAttached()
      await field.fill('something')
      expect(await bottom(page, '.typed input')).toBeLessThan(line)
      expect(await bottom(page, '.feedback')).toBeLessThanOrEqual(line)
      expect((await page.locator('.ask').boundingBox())!.y).toBeGreaterThanOrEqual(0)
      expect(await page.getByRole('navigation', { name: 'Main' }).boundingBox()).toEqual(sidebar)
      if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/keys-${theme}-${width}.png` })

      // A push from the browser is undone.
      await page.evaluate(() => {
        document.body.style.minHeight = '3000px'
        scrollTo(0, 200)
        window.visualViewport!.dispatchEvent(new Event('scroll'))
      })
      expect(await page.evaluate(() => scrollY)).toBe(0)

      await keyboard(page, 0)
      await expect(page.locator('html[data-keyboard]')).toHaveCount(0)
    })
