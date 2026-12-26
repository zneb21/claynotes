import { expect, test } from '@playwright/test'
import { biology, pdf, pptx } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

test('opens and keeps working with no network after the first visit', async ({ page, context }) => {
  test.setTimeout(90_000)
  const outside: string[] = []
  page.on('request', (r) => new URL(r.url()).origin !== new URL(page.url()).origin && page.url() !== 'about:blank' && outside.push(r.url()))
  await page.goto('./')
  await expect(page.getByText('Ready offline')).toBeVisible({ timeout: 80_000 })
  await context.setOffline(true)
  await page.reload()
  await addSubject(page, 'Biology')
  await addFiles(page, [file('Leaves.pdf', pdf([{ title: 'Photosynthesis', text: biology }])), file('Slides.pptx', await pptx([{ title: 'Leaf', lines: ['Green'] }]))], 'Biology')
  await expect(page.getByText('Added 2 files')).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: 'Slides' }).waitFor()
  await page.getByRole('link', { name: 'Leaves' }).click()
  await expect(page.getByRole('button', { name: 'What is photosynthesis?' })).toBeVisible()
  await page.getByRole('button', { name: 'Show original' }).click()
  await expect(page.getByText('Page 1 of 1')).toBeVisible()
  expect(outside).toEqual([])
})

test('the device test also opens offline', async ({ page, context }) => {
  test.setTimeout(90_000)
  await page.goto('./')
  await expect(page.getByText('Ready offline')).toBeVisible({ timeout: 80_000 })
  await context.setOffline(true)
  await page.goto('./device-test.html')
  await expect(page.getByRole('heading', { name: 'Device test' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start question test' })).toBeEnabled()
})
