import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { biology, pdf } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'
import { expect, test } from './test'

const own = `LEAVES AND LIGHT

Chlorophyll
- Green pigment
- Takes in red and blue light

Stomata
- Pores in the leaf

1. Open by day
2. Close at night`

// Safari's test engine saves spaces as underscores.
async function save(page: Page) {
  const button = page.getByRole('button', { name: 'Save PDF' })
  await expect(page.locator('.print-result')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 })
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()])
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(await download.path())), verbosity: 0 }).promise
  const texts: string[] = []
  for (let n = 1; n <= pdf.numPages; n++) texts.push((await (await pdf.getPage(n)).getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join(' ').replace(/\s+/g, ' '))
  const [, , width, height] = (await pdf.getPage(1)).view
  return { name: download.suggestedFilename().replaceAll('_', ' '), pages: pdf.numPages, texts, all: texts.join(' '), size: [width, height] }
}
async function drawn(page: Page) {
  await expect(page.locator('.print-result')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 })
  await expect(page.locator('.sheets')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 })
  const first = page.locator('.sheets canvas').first()
  await first.scrollIntoViewIfNeeded({ timeout: 30_000 })
  await expect(first).toHaveAttribute('data-drawn', 'yes', { timeout: 30_000 })
}

for (const [theme, mode, width, height] of [
  ['otter', 'light', 1180, 820],
  ['handmade', 'light', 820, 1180],
  ['otter', 'dark', 390, 844],
  ['handmade', 'dark', 1180, 820],
] as const)
  test(`a file becomes a reviewer to print, in ${mode} ${theme} at ${width}`, async ({ page }) => {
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
      if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/print-${name}-${theme}-${width}.png`, fullPage: true })
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect(await page.locator('main :is(a, button)').evaluateAll((all: HTMLElement[]) => all.filter((e) => e.offsetParent && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => e.textContent))).toEqual([])
    }
    await page.goto('./#/print')
    await expect(page.getByRole('heading', { name: 'Nothing to print yet' })).toBeVisible()
    await page.goto('./')
    await page.getByRole('button', { name: 'Try a sample' }).click()
    await page.getByRole('link', { name: /How memory works/ }).click()
    await expect(page.locator('.q').first()).toBeVisible()
    await check('file')
    await page.getByRole('link', { name: 'Print a reviewer' }).click()
    await expect(page.getByRole('heading', { name: 'Printable reviewer' })).toBeVisible()
    await drawn(page)
    await check('otter')
    const otter = await save(page)
    expect(otter.name).toMatch(/ reviewer\.pdf$/)
    // Notes written as questions print as terms.
    expect(otter.all).toMatch(/encoding/i)
    expect(otter.all).not.toMatch(/what is encoding/i)
    await page.getByRole('button', { name: /^Simple/ }).click()
    await expect(page.locator('.print-result')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 })
    await drawn(page)
    await check('simple')
    expect((await save(page)).all).toMatch(/encoding/i)
  })

test('several subjects, their own headings, and choices that are remembered', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Botany')
  await addSubject(page, 'Biology')
  await addFiles(page, [file('My notes.txt', own)], 'Botany')
  await expect(page.locator('.files li')).toHaveCount(1)
  await addFiles(page, [file('Leaves.pdf', pdf([{ title: 'Photosynthesis', text: biology }])), file('More.txt', `${biology} It ends here.`)], 'Biology')
  await expect(page.getByText('PDF · 1 page')).toBeVisible()
  await page.goto('./#/library')
  await page.getByRole('link', { name: 'Print a reviewer' }).click()
  await expect(page.getByText('Nothing chosen yet')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save PDF' })).toHaveCount(0)
  const subjects = page.getByRole('group', { name: 'Subjects' })
  await subjects.getByRole('button', { name: /Botany/ }).click()
  await subjects.getByRole('button', { name: /Biology/ }).click()
  await page.getByRole('group', { name: 'Files in Biology' }).getByRole('button', { name: 'More' }).click()
  await page.getByLabel('Your name (optional)').fill('Ana Niño')
  await page.getByLabel('Class or section (optional)').fill('Section 2')
  await page.getByLabel('Paper').selectOption('Long (8.5 x 13)')
  await expect(page.locator('.print-result [role=status]')).toHaveText(/^\d+ pages from 2 files$/, { timeout: 30_000 })
  const both = await save(page)
  expect(both.name).toBe('My reviewer.pdf')
  expect(both.size).toEqual([612, 936])
  expect(both.all).toContain('Ana Niño')
  // Each subject has its own page, and a reviewer someone wrote keeps its order.
  const mine = both.texts.find((t) => t.includes('Green pigment'))!
  expect(mine).toMatch(/LEAVES AND LIGHT.*Chlorophyll.*Green pigment.*Stomata.*Pores in the leaf.*1\. *Open by day/)
  expect(mine).not.toContain('Photosynthesis')

  await page.reload()
  await expect(page.getByLabel('Your name (optional)')).toHaveValue('Ana Niño')
  await expect(page.getByLabel('Paper')).toHaveValue('long')
})

test('changing your mind quickly still prints what you chose last', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Try a sample' }).click()
  await page.getByRole('link', { name: /How memory works/ }).click()
  await page.getByRole('link', { name: 'Print a reviewer' }).click()
  for (const name of ['Large', 'Small', 'Detailed', 'Short', 'Large']) {
    await page.getByRole('button', { name, exact: true }).click()
    // Long enough for some to start and be stopped half way.
    await page.waitForTimeout(400)
  }
  await page.getByLabel('Paper').selectOption('Long (8.5 x 13)')
  const { size, all } = await save(page)
  expect(size).toEqual([612, 936])
  expect(all).toMatch(/encoding/i)
})

test('it works without internet, from the first time', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByText('Ready offline')).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Try a sample' }).click()
  await expect(page.getByRole('link', { name: /How memory works/ })).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: 'Print a reviewer' }).click()
  expect((await save(page)).pages).toBeGreaterThan(0)
})

test('on an iPad, one button opens the share sheet, which can print', async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (q: string) => (q === '(pointer: coarse)' ? ({ ...real(q), matches: true } as MediaQueryList) : real(q))
    Object.assign(navigator, {
      canShare: () => true,
      share: ({ files }: { files: File[] }) => {
        document.title = `shared ${files[0]!.type} ${files[0]!.name}`
        return Promise.resolve()
      },
    })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Try a sample' }).click()
  await page.getByRole('link', { name: 'Print a reviewer' }).click()
  await page.getByRole('button', { name: 'Save or print' }).click({ timeout: 30_000 })
  await expect(page).toHaveTitle(/^shared application\/pdf .+ reviewer\.pdf$/)
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toHaveCount(0)
})
