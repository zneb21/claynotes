import { expect, test } from '@playwright/test'

test('a visitor can try the app without a file', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Try a sample' }).click()
  await expect(page.getByRole('heading', { name: 'Sample: How learning works' })).toBeVisible()
  await expect(page.getByText('Text · 4 sections')).toHaveCount(2)
  await page.getByRole('link', { name: /How memory works/ }).click()
  await page.getByRole('button', { name: 'What is encoding?' }).click()
  await expect(page.locator('.ans').first()).toContainText('turning an experience into a memory')
})
