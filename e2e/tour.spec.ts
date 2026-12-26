import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const card = (page: Page) => page.getByRole('dialog', { name: 'Guided tour' })
const says = (page: Page, title: string) => expect(card(page).getByRole('heading', { name: title })).toBeVisible()
const press = (page: Page, name: string) => card(page).getByRole('button', { name, exact: true }).click()

async function toNotes(page: Page) {
  await page.goto('./#/today')
  await page.getByRole('button', { name: 'Show me around' }).click()
  await says(page, 'Hi! I will show you around')
  await press(page, 'Let us go')
  await says(page, 'Tap Add')
  await page.locator('.app nav .plus').click()
  await says(page, 'Your files go here')
  await press(page, 'Use the sample')
  await says(page, 'Open a file')
  await page.locator('.files li:first-child > a').click()
  await says(page, 'Notes are questions')
}

for (const [theme, width, height] of [['otter', 1180, 820], ['otter', 820, 1180], ['handmade', 820, 1180], ['handmade', 390, 844]] as const)
  test(`the live tour follows real taps from start to end in ${theme} at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    test.setTimeout(90_000)
    await page.addInitScript((t) => localStorage.setItem('claynotes-theme', t), theme)
    const shot = async (name: string) => {
      if (!process.env.TOUR_SHOTS) return
      await page.waitForTimeout(1300)
      await page.screenshot({ path: `${process.env.TOUR_SHOTS}/tour-${theme}-${page.viewportSize()!.width}-${name}.png` })
    }
    await toNotes(page)
    await shot('notes')
    // The file text beside the notes keeps its heading above the paragraph.
    if (width > 1000) {
      const [heading, text] = await Promise.all([page.locator('.source .paper h2').boundingBox(), page.locator('.source .paper p').first().boundingBox()])
      expect(heading!.y + heading!.height).toBeLessThanOrEqual(text!.y)
    }
    expect((await new AxeBuilder({ page }).include('.tour-card').analyze()).violations).toEqual([])
    await page.locator('.qa:first-of-type li:first-child .q').click()
    await says(page, 'There is the answer')
    await press(page, 'Next')
    await page.locator('.note-head .go').click()
    await says(page, 'Pick 5 questions')
    await shot('count')
    await page.locator('.how .even label', { hasText: /^5$/ }).click()
    await says(page, 'Start the quiz')
    await page.getByRole('button', { name: 'Start quiz' }).click()
    await says(page, 'Answer it')
    await shot('answer')
    for (let i = 0; i < 5; i++) {
      const typed = page.locator('.typed input')
      if (await typed.count()) {
        await typed.fill('a guess')
      } else await page.locator('.choices button').first().click()
      await page.getByRole('button', { name: 'I am sure' }).click()
      if (!i) {
        await says(page, 'You always see why')
        await shot('why')
      }
      await page.locator('.feedback:has(.say-so) .go').click()
      if (!i) {
        await says(page, 'Finish the quiz')
        await shot('quiet')
      }
    }
    await says(page, 'Your score')
    await shot('score')
    await press(page, 'Next')
    await page.locator('.app nav a[href="#/today"]').click()
    await says(page, 'Review your cards')
    await shot('today')
    await page.locator('.hero a.go').click()
    await says(page, 'Pick a subject')
    await page.locator('.scopes a, .scopes button').first().click()
    await says(page, 'Tap the card')
    await shot('card')
    await page.locator('.deck').click()
    await says(page, 'Did you know it?')
    await shot('rate')
    await page.locator('.review .rates button').last().click()
    await says(page, 'Stop any time')
    await page.locator('.quiz-top .back').click()
    await says(page, 'See how you are doing')
    await page.locator('.app nav a[href="#/progress"]').click()
    await says(page, 'Your progress')
    await press(page, 'Next')
    await page.locator('.app nav a[href="#/settings"]').click()
    await says(page, 'Choose your look')
    await shot('look')
    await press(page, 'Next')
    await says(page, 'You know the way now')
    await shot('bye')
    await press(page, 'Remove the sample')
    await expect(card(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Show me around' })).toBeVisible()
    await page.goto('./#/library')
    await expect(page.locator('main')).not.toContainText('Sample:')
  })

test('the tour survives a restart, brings you back, and never removes your own files', async ({ page }) => {
  await toNotes(page)
  await page.reload()
  await says(page, 'Notes are questions')
  await page.evaluate(() => (location.hash = '#/progress'))
  await says(page, 'You found another page')
  await press(page, 'Take me back')
  await says(page, 'Notes are questions')
  const subject = await page.evaluate(() => (JSON.parse(localStorage.getItem('claynotes-tour')!) as { subject: string }).subject)
  await page.evaluate((id) => (location.hash = `#/library/${id}`), subject)
  await says(page, 'You found another page')
  await page.locator('.panel-top + input[type=file]').setInputFiles({ name: 'My own notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Osmosis is the movement of water through a membrane. Water moves from low to high solute concentration.') })
  await expect(page.getByText('My own notes')).toBeVisible()
  await press(page, 'End the tour')
  await press(page, 'Remove the sample')
  await page.goto('./#/library')
  await expect(page.getByText('My own notes')).toBeVisible()
})
