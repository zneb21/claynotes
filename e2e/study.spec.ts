import { expect, test, type Page } from './test'
import { biology, computing, economics, pdf } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

const lecture = pdf([
  { title: 'Photosynthesis', text: biology },
  { title: 'Markets', text: economics },
  { title: 'Operating systems', text: computing },
])

async function open(page: Page) {
  await page.goto('./')
  await addSubject(page, 'Science')
  await addFiles(page, [file('Lecture.pdf', lecture)], 'Science')
  await page.getByRole('link', { name: 'Lecture' }).click()
  await expect(page.getByRole('heading', { name: 'Lecture', level: 1 })).toBeVisible()
}

test('notes open as questions, link to their page, and keep edits', async ({ page }) => {
  await open(page)
  const first = page.locator('.q').first()
  await expect(first).toHaveAttribute('aria-expanded', 'false')
  await page.locator('.q', { hasText: 'What is a thread?' }).click()
  await expect(page.locator('.ans')).toContainText('A smaller unit of work')
  await page.locator('.ans').getByRole('button', { name: 'Page 3' }).click()
  await expect(page.getByText('Page 3 of 3')).toBeVisible()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Answer').fill('The smallest unit a CPU runs.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await page.locator('.q', { hasText: 'What is a thread?' }).click()
  await expect(page.locator('.ans')).toContainText('The smallest unit a CPU runs.')
})

test('a practice quiz explains each answer and ends in a score with areas to improve', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Quiz me' }).click()
  await page.locator('.pills').getByText('5', { exact: true }).click()
  for (const other of ['Fill in the blank', 'Identification', 'True or false']) await page.getByLabel(other).uncheck()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`Question ${i} of 5`)).toBeVisible()
    if (i === 3) await page.reload() // closing the app keeps the quiz
    await page.locator('.choice').first().click()
    await page.getByRole('button', { name: i % 2 ? 'I am sure' : 'I am guessing' }).click()
    await expect(page.locator('.choice.yes')).toHaveCount(1)
    await page.getByRole('button', { name: i < 5 ? 'Next' : 'See results' }).click()
  }
  const right = Number((await page.getByRole('heading', { name: /^\d of 5$/ }).textContent())![0])
  await expect(page.getByText(`${right * 20}% right`)).toBeVisible()
  await expect(page.locator('.missed li')).toHaveCount(5 - right)
  await page.goto('./#/progress')
  await expect(page.getByRole('link', { name: new RegExp(`Lecture.*${right * 20}%`) })).toBeVisible()
})

test('exam mode is timed, waits until the end, and typed answers can be overruled', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Quiz me' }).click()
  await page.locator('.pills').getByText('5', { exact: true }).click()
  for (const other of ['Fill in the blank', 'Multiple choice', 'True or false']) await page.getByLabel(other).uncheck()
  await page.getByRole('switch', { name: /Exam mode/ }).check()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await expect(page.getByRole('timer')).toHaveText(/^[45]:\d\d$/)
  await page.getByPlaceholder('Your answer').fill('my own wording')
  await page.getByRole('button', { name: 'Next' }).click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByText('4 not answered yet.').or(page.getByText('1 not answered yet.'))).toBeVisible()
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: '0 of 5' })).toBeVisible()
  await expect(page.getByText('4 skipped')).toBeVisible()
  await page.getByRole('button', { name: 'I was right' }).click()
  await expect(page.getByRole('heading', { name: '1 of 5' })).toBeVisible()
})

test('flashcards can be added, deleted, undone and reviewed until done', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Science')
  await page.getByRole('button', { name: 'Add a card' }).click()
  await page.getByLabel('Term', { exact: true }).fill('Powerhouse of the cell')
  await page.getByLabel('Definition', { exact: true }).fill('Mitochondrion')
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByRole('button', { name: /^Delete card/ }).click()
  await expect(page.getByText('No flashcards yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.goto('./#/today')
  await expect(page.getByRole('heading', { name: '1 card to go' })).toBeVisible()
  await page.getByRole('link', { name: 'Start reviewing' }).click()
  // You choose what to review, and can search for it.
  await page.getByLabel('Find a subject or file').fill('nothing like this')
  await expect(page.getByText('Nothing found')).toBeVisible()
  await page.getByLabel('Find a subject or file').fill('scie')
  await page.getByRole('link', { name: /^Science 1 card/ }).click()
  // Tapping the card turns it over, and back again.
  const card = page.locator('.deck .flip')
  await card.click()
  await expect(card).toHaveAttribute('data-open', 'true')
  await expect(page.locator('.flash-back')).toHaveText('Mitochondrion')
  await card.click()
  await expect(card).not.toHaveAttribute('data-open')
  await page.getByRole('button', { name: 'Still learning' }).click()
  await expect(page.locator('.bubble')).toBeVisible()
  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.getByRole('button', { name: 'I knew it' }).click()
  await expect(page.getByRole('heading', { name: 'All caught up' })).toBeVisible()
})

test('a keyboard can answer, and an old library is reminded to back up', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Quiz me' }).click()
  for (const other of ['Fill in the blank', 'Identification', 'True or false']) await page.getByLabel(other).uncheck()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await expect(page.locator('.choice')).toHaveCount(4)
  await page.keyboard.press('b')
  await expect(page.locator('.choice').nth(1)).toHaveAttribute('aria-pressed', 'true')
  await page.clock.setFixedTime(Date.now() + 8 * 86_400_000)
  await page.goto('./#/today')
  await page.reload()
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(page.locator('.remind')).toHaveCount(0)
})

test('a quiz covers the subject you pick, and counts right answers in a row', async ({ page }) => {
  await open(page)
  await page.goto('./#/quiz')
  await page.getByRole('button', { name: /^Science/ }).click()
  await expect(page.locator('.begin')).toContainText('Science')
  await page.locator('.pills').getByText('5', { exact: true }).click()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByText(`Question ${i} of 5`)).toBeVisible()
    const answer = await page.evaluate(() => {
      const run = JSON.parse(localStorage.getItem('claynotes-quiz')!) as { at: number; questions: { answer: string }[] }
      return run.questions[run.at]!.answer
    })
    if (await page.locator('.choice').count()) await page.locator('.choice').getByText(answer, { exact: true }).click()
    else await page.getByPlaceholder('Your answer').fill(answer)
    await page.getByRole('button', { name: 'I am sure' }).click()
    if (i > 1) await expect(page.locator('.streak')).toHaveText(`${i} in a row`)
    if (i === 3) await expect(page.locator('.feedback strong')).toContainText('Three in a row')
    await page.getByRole('button', { name: 'Next' }).click()
  }
})
