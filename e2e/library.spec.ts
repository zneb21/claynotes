import { expect, test } from '@playwright/test'
import { biology, computing, docx, economics, pdf, pptx } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

const lines = (text: string) => text.split(/(?<=\.) /)

test('reads PDF, Word, PowerPoint and text, and sorts them', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Biology')
  await addSubject(page, 'Economics')
  await page.goto('./#/library')
  await addFiles(page, [
    file('Leaves.pdf', pdf([{ title: 'Photosynthesis', text: biology }, { title: 'Review', text: biology }])),
    file('Prices.docx', await docx([{ style: 'Heading1', text: 'Markets' }, { text: economics }])),
    file('Systems.pptx', await pptx([{ title: 'Kernel', lines: lines(computing) }])),
    file('todo.txt', 'Bring a pencil on Monday.'),
  ])
  await expect(page.getByRole('link', { name: 'Biology 1 file' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Economics 1 file' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Computer Science 1 file' })).toBeVisible()
  await expect(page.locator('.files li')).toHaveCount(1)

  await page.getByRole('link', { name: 'Biology 1 file' }).click()
  await page.getByRole('link', { name: 'Leaves' }).click()
  await page.getByRole('button', { name: 'Show original' }).click()
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
  await expect.poll(() => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.width > 0 && c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 0 && v < 90))).toBe(true)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Text' }).click()
  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible()
  await expect(page.locator('.paper').getByText('Chlorophyll absorbs mostly red')).toBeVisible()
})

test('a file added to a subject stays there, and moving can be undone', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Economics')
  await addSubject(page, 'Biology')
  await addFiles(page, [file('Leaves.txt', biology)], 'Economics')
  await expect(page.getByText('Text · 1 section')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Economics' })).toBeVisible()
  await page.getByRole('button', { name: 'Options for Leaves' }).click()
  await page.getByRole('button', { name: 'Move to another subject' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Biology' }).click()
  await expect(page.getByText('No files yet')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('link', { name: 'Leaves' })).toBeVisible()
})

test('a subject made for you can be undone, and a file can move to a new subject', async ({ page }) => {
  await page.goto('./')
  await addFiles(page, [file('Systems.txt', computing)])
  await expect(page.getByText('Made Computer Science for Systems')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Unsorted' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Computer Science/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'Move Systems' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'New subject' }).click()
  await page.getByLabel('Name').fill('Block 4')
  await page.getByRole('button', { name: 'Add subject' }).click()
  await page.getByRole('link', { name: 'Block 4 1 file' }).click()
  await page.getByLabel('Files for Block 4').setInputFiles([file('Prices.txt', economics)])
  await expect(page.locator('.files li')).toHaveCount(2)
  await expect(page.locator('.about')).toContainText('2files')
})

test('explains files it cannot use', async ({ page }) => {
  await page.goto('./')
  await addFiles(page, [file('old.ppt', 'x'), file('empty.txt', '')])
  await expect(page.getByRole('alert')).toContainText('save it as .pptx')
  await expect(page.getByRole('alert')).toContainText('This file is empty')
  await page.getByRole('button', { name: 'Close' }).click()
  await addFiles(page, [file('broken.pdf', 'not a pdf')])
  await expect(page.getByText('This PDF is damaged and could not be opened.')).toBeVisible()
})

test('a backup brings everything to another device', async ({ page, browser }) => {
  await page.goto('./')
  await addSubject(page, 'Biology')
  await addFiles(page, [file('Leaves.txt', biology)], 'Biology')
  await expect(page.getByText('Text · 1 section')).toBeVisible()
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Back up everything' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save backup file' }).click()
  const path = await (await download).path()

  const other = await (await browser.newContext()).newPage()
  await other.goto(new URL('./#/settings', page.url()).href)
  await other.getByLabel('Backup file').setInputFiles(path)
  await expect(other.getByText(/^Restored\./)).toBeVisible()
  await other.getByRole('link', { name: 'Library' }).click()
  await other.getByRole('link', { name: 'Biology 1 file' }).click()
  await other.getByRole('link', { name: 'Leaves' }).click()
  await other.getByRole('button', { name: 'Show original' }).click()
  await expect(other.locator('.paper').getByText('Chlorophyll absorbs mostly red')).toBeVisible()
})
