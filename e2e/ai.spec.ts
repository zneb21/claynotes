import { expect, test } from '@playwright/test'
import { biology, pdf } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

test('a chatbot reply becomes notes, and invented quotes are left out', async ({ page, context, browserName }) => {
  // Only Chromium lets a test read the clipboard.
  const readable = browserName === 'chromium'
  if (readable) await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./')
  await addSubject(page, 'Biology')
  await addFiles(page, [file('Leaves.pdf', pdf([{ title: 'Photosynthesis', text: biology }]))], 'Biology')
  await page.getByRole('link', { name: 'Leaves' }).click()
  await page.getByRole('button', { name: 'Improve' }).click()
  await page.getByRole('button', { name: 'Use', exact: true }).click()
  await page.getByRole('button', { name: 'Copy prompt' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  if (readable) expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('## Photosynthesis')

  const quote = 'Carbon dioxide enters the leaf through small pores called stomata.'
  const note = (question: string, q = quote) => ({ question, answer: 'Through its stomata.', quote: q, terms: ['stomata'] })
  await page.getByLabel('Paste the reply here').fill('Sure!')
  await page.getByRole('button', { name: 'Add notes' }).click()
  await expect(page.getByRole('alert')).toContainText('whole reply')
  await page.getByLabel('Paste the reply here').fill('```json\n' + JSON.stringify({ topics: [{ topic: 'Photosynthesis', notes: [note('How does a leaf breathe in?'), note('Where are the pores for gas?'), note('What did it invent?', 'Leaves have tiny lungs inside.')], questions: [] }] }) + '\n```')
  await page.getByRole('button', { name: 'Add notes' }).click()
  await expect(page.getByText('Added 2 notes and 0 questions. 1 did not match the file and was left out.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'How does a leaf breathe in?' })).toBeVisible()
  await expect(page.getByText('What did it invent?')).toHaveCount(0)
})

test('the app explains a crash caused by a model, and still works', async ({ page }) => {
  // Closing normally clears this mark, so it has to be planted as the app opens.
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('crashed')) localStorage.setItem('claynotes-ai-busy', 'Qwen3.5-2B-q4f16_1-MLC')
    sessionStorage.setItem('crashed', '1')
  })
  await page.goto('./#/settings')
  await expect(page.getByRole('alert')).toContainText('Try the small model')
  await page.reload()
  await expect(page.getByText('Try the small model')).toHaveCount(0)
})
