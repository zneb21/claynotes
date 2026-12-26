import { expect, test } from '@playwright/test'

test('opens with no network after the first visit', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByText('Page saved for offline')).toBeVisible({ timeout: 45_000 })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Device test' })).toBeVisible()
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start question test' })).toBeEnabled()
})
