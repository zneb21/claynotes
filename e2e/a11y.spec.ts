import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const [theme, mode] of [['otter', 'light'], ['otter', 'dark'], ['handmade', 'light'], ['handmade', 'dark']])
  test(`every main screen passes the accessibility checks in ${theme} ${mode}`, async ({ page }) => {
    test.setTimeout(60_000)
    // Without motion, so colours are measured once a screen has settled and not while it fades in.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(([t, m]) => {
      localStorage.setItem('claynotes-theme', t!)
      localStorage.setItem('claynotes-mode', JSON.stringify(m))
    }, [theme, mode])
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect.soft(violations.map((v) => `${name}: ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
    }
    await page.goto('./')
    await check('welcome')
    await page.getByRole('button', { name: 'Try a sample' }).click()
    await expect(page.getByText('Text · 4 sections')).toHaveCount(2)
    await check('subject')
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await page.getByRole('radio', { name: 'Night' }).check()
    await check('look')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await check('dyed subject')
    await page.getByRole('link', { name: /How memory works/ }).click()
    await page.locator('.q').first().click()
    await check('notes')
    for (const [path, ready] of [['today', 'to go'], ['library', 'Sample: How learning works'], ['cards', 'What do you want to review?'], ['cards/due', 'Show answer'], ['quiz', 'Start quiz'], ['search', 'Finds words'], ['settings', 'Device test'], ['progress', 'Progress'], ...Array.from({ length: 8 }, (_, i) => [`guide/${i + 1}`, `step ${i + 1} of 8`] as const)] as const) {
      await page.goto(`./#/${path}`)
      await expect(page.getByText(ready).last()).toBeVisible()
      await check(path)
    }
    await page.goto('./#/quiz')
    await page.locator('.pills').getByText('5', { exact: true }).click()
    await page.getByRole('button', { name: 'Start quiz' }).click()
    await expect(page.getByText('Question 1 of 5')).toBeVisible()
    await check('question')
    for (let i = 1; i <= 5; i++) {
      await page.getByRole('button', { name: 'I do not know' }).click()
      if (i === 1) await check('explanation')
      await page.getByRole('button', { name: i < 5 ? 'Next' : 'See results' }).click()
    }
    await expect(page.getByText('% right')).toBeVisible()
    await check('results')
    await page.goto('./#/mistakes')
    await expect(page.locator('.missed li').first()).toBeVisible()
    await check('mistakes')
  })
