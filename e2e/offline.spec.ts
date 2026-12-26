import { expect, test } from '@playwright/test'

test('opens and keeps working with no network after the first visit', async ({ page, context }) => {
  const outside: string[] = []
  page.on('request', (r) => new URL(r.url()).origin !== new URL(page.url()).origin && page.url() !== 'about:blank' && outside.push(r.url()))
  await page.goto('./')
  await expect(page.getByText('Ready offline')).toBeVisible({ timeout: 45_000 })
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'New subject' }).click()
  await page.getByLabel('Name').fill('Biology')
  await page.getByRole('button', { name: 'Add subject' }).click()
  await expect(page.getByRole('heading', { name: 'Biology' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Biology' })).toBeVisible()
  expect(outside).toEqual([])
})

test('the device test also opens offline', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByText('Ready offline')).toBeVisible({ timeout: 45_000 })
  await context.setOffline(true)
  await page.goto('./device-test.html')
  await expect(page.getByRole('heading', { name: 'Device test' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start question test' })).toBeEnabled()
})
