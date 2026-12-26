import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './test'

for (const [theme, mode, width, height] of [
  ['otter', 'light', 1180, 820],
  ['handmade', 'light', 820, 1180],
  ['otter', 'dark', 390, 844],
  ['handmade', 'dark', 1180, 820],
] as const)
  test(`cards show a term and its definition, either side first, in ${mode} ${theme} at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(
      ([t, m]) => {
        localStorage.setItem('claynotes-theme', t!)
        localStorage.setItem('claynotes-mode', JSON.stringify(m))
      },
      [theme, mode],
    )
    const check = async (name: string) => {
      if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/${name}-${theme}-${width}.png` })
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    /** The words sit in the middle of the side that is showing. */
    const centred = async (side: string) => {
      const off = await page.locator(`.deck .${side}`).evaluate((face) => {
        const [box, body] = [face, face.querySelector('.card-body')!].map((e) => e.getBoundingClientRect())
        return [box!.x + box!.width / 2 - body!.x - body!.width / 2, box!.y + box!.height / 2 - body!.y - body!.height / 2].map((n) => Math.round(Math.abs(n)))
      })
      expect(Math.max(...off)).toBeLessThanOrEqual(8)
    }
    await page.goto('./')
    await page.getByRole('button', { name: 'Try a sample' }).click()
    await page.getByRole('link', { name: /How memory works/ }).click()
    await page.getByRole('button', { name: /^Flashcards/ }).click()
    const mini = page.locator('.cards li', { has: page.getByRole('button', { name: 'Edit card: Encoding', exact: true }) })
    await expect(mini.locator('.mini-front')).toHaveText('Encoding')
    await expect(page.locator('.cards')).not.toContainText('What is')
    await page.getByRole('button', { name: 'Definition first' }).click()
    await expect(mini.locator('.mini-front')).toContainText('The process of turning an experience')
    await expect(mini.locator('.mini-back')).toHaveText('Encoding')
    await check('list')

    // The choice is kept for reviewing, and can be changed there.
    await page.getByRole('link', { name: 'Review these cards' }).click()
    const flip = page.locator('.deck .flip')
    const left = page.locator('.track [role=status]')
    await expect(flip).toBeVisible()
    while (!(await flip.locator('.face-front h1').textContent())!.startsWith('The process of turning')) {
      const count = (await left.textContent())!
      await page.getByRole('button', { name: 'Show answer' }).click()
      await page.getByRole('button', { name: 'I knew it' }).click()
      await expect(left).not.toHaveText(count)
    }
    await expect(flip.locator('.face-front h1')).toContainText('The process of turning an experience')
    await expect(flip.locator('.face-front')).not.toContainText('Encoding')
    await centred('face-front')
    await check('definition')
    await page.getByRole('button', { name: 'Show answer' }).click()
    await centred('face-back')
    await check('definition-turned')
    await page.getByRole('button', { name: 'Term first' }).click()
    await expect(flip).not.toHaveAttribute('data-open')
    await expect(flip.locator('.face-front h1')).toHaveText('Encoding')
    await centred('face-front')
    await check('term')
    await page.getByRole('button', { name: 'Show answer' }).click()
    await expect(flip.locator('.flash-back')).toContainText('The process of turning an experience')
    await centred('face-back')
    await check('term-turned')
    // Every other card too, whether it is a hint, a long meaning or a question.
    const rest = Number((await left.textContent())!.match(/\d+/)![0])
    for (let i = 1; i < rest; i++) {
      const count = (await left.textContent())!
      await page.getByRole('button', { name: 'I knew it' }).click()
      await expect(left).not.toHaveText(count)
      await centred('face-front')
      if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/each-${theme}-${width}-${i}.png` })
      await page.getByRole('button', { name: 'Show answer' }).click()
      await centred('face-back')
      if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/each-${theme}-${width}-${i}b.png` })
    }
  })
