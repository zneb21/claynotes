import { expect, test } from '@playwright/test'
import { biology, economics, pdf } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

const lecture = pdf([
  { title: 'Photosynthesis', text: biology },
  { title: 'Markets', text: economics },
])

test('missed questions are kept, and can be practised', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Science')
  await addFiles(page, [file('Lecture.pdf', lecture)], 'Science')
  await page.getByRole('button', { name: 'Quiz me on Science' }).click()
  await page.locator('.pills').getByText('5', { exact: true }).click()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  for (let i = 1; i <= 5; i++) {
    await page.getByRole('button', { name: 'I do not know' }).click()
    await page.getByRole('button', { name: i < 5 ? 'Next' : 'See results' }).click()
  }
  await expect(page.getByText('% right')).toBeVisible()
  await page.goto('./#/mistakes')
  await expect(page.locator('.missed li')).toHaveCount(5)
  await page.getByRole('button', { name: 'Practise 5' }).click()
  await expect(page.getByText('Question 1 of 5')).toBeVisible()
  await page.goto('./#/today')
  await expect(page.getByText('5 mistakes to fix')).toBeVisible()
})

test('an exam date makes a plan that can go in a calendar', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Science')
  await addFiles(page, [file('Lecture.pdf', lecture)], 'Science')
  await expect(page.getByRole('button', { name: 'Quiz me on Science' })).toBeVisible()
  await page.getByRole('button', { name: 'Add an exam' }).click()
  await page.getByLabel('Name').fill('Midterm')
  await page.getByLabel('Date').fill(new Date(Date.now() + 6 * 86_400_000).toLocaleDateString('en-CA'))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Midterm, in 6 days' })).toBeVisible()
  await expect(page.getByText('0 of 2 topics finished. Today: Photosynthesis.')).toBeVisible()
  const saved = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Add to calendar' }).click()
  expect((await saved).suggestedFilename()).toMatch(/^Science[ _]Midterm\.ics$/)
  await page.goto('./#/today')
  await expect(page.getByText('In 6 days. Today: Photosynthesis')).toBeVisible()
  await page.getByRole('button', { name: 'Study' }).click()
  await expect(page.getByText('Question 1 of 5')).toBeVisible()
})

test('search finds notes and original text, and opens the right page', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Science')
  await addFiles(page, [file('Lecture.pdf', lecture)], 'Science')
  await expect(page.getByText('PDF · 2 pages')).toBeVisible()
  await page.goto('./#/library')
  await page.getByRole('link', { name: 'Search' }).click()
  await page.getByRole('searchbox').fill('equilibrium surplus')
  await page.getByRole('link', { name: /Lecture/ }).last().click()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('equilibrium surplus')
  await page.getByRole('searchbox').fill('zebra')
  await expect(page.getByText('Nothing found for “zebra”')).toBeVisible()
})

test('the focus timer runs on every page and offers a break', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  await addSubject(page, 'Science')
  await addFiles(page, [file('Lecture.pdf', lecture)], 'Science')
  await page.clock.runFor(3000)
  await expect(page.getByText('PDF · 2 pages')).toBeVisible()
  await page.goto('./#/today')
  await page.getByRole('button', { name: 'Focus for 25 minutes' }).click()
  await page.goto('./#/quiz')
  await expect(page.getByRole('timer')).toContainText('Focus 25:00')
  await page.clock.fastForward('25:01')
  await expect(page.getByText('Time for a break')).toBeVisible()
  await page.getByRole('button', { name: '5 min' }).click()
  await expect(page.getByRole('timer')).toContainText('Break')
  await page.getByRole('button', { name: 'Stop the timer' }).click()
  await expect(page.getByRole('timer')).toHaveCount(0)
})
