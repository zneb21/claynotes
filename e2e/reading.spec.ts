import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './test'

for (const [theme, mode, width, height] of [
  ['otter', 'light', 1180, 820],
  ['handmade', 'light', 1180, 820],
  ['otter', 'dark', 820, 1180],
  ['handmade', 'dark', 390, 844],
] as const)
  test(`a file opens as key points, with the full text one tap away, in ${mode} ${theme} at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(
      ([t, m]) => {
        localStorage.setItem('claynotes-theme', t!)
        localStorage.setItem('claynotes-mode', JSON.stringify(m))
      },
      [theme, mode],
    )
    const shot = async (name: string) => {
      if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/${name}-${theme}-${width}.png` })
    }
    await page.goto('./')
    await page.getByRole('button', { name: 'Try a sample' }).click()
    await page.getByRole('link', { name: /Study methods that work/ }).click()
    await expect(page.locator('.overview li')).toHaveCount(2)
    if (width < 1000) await page.getByRole('button', { name: 'Show original' }).click()
    const source = page.locator('.source')
    await expect(source.locator('.points li').first()).toContainText('Pulling information out of memory')
    await expect(source).not.toContainText('since it stops mistakes')
    await shot('points')
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([])
    await source.getByRole('button', { name: 'Full text' }).click()
    await expect(source).toContainText('since it stops mistakes from being learned.')
    await shot('full')
    await source.getByRole('button', { name: 'Key points' }).click()
    // A note that points at its place in the file shows every word there.
    await page.locator('.q').first().click()
    await page.locator('.ans').getByRole('button', { name: 'Section 1' }).click()
    await expect(source).toContainText('since it stops mistakes from being learned.')
  })
