import { expect, test, type Page } from '@playwright/test'

async function add(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Add subject' }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
}

test('add, edit, delete and undo a subject', async ({ page }) => {
  await page.goto('./')
  await add(page, 'Biology')
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Name').fill('Marine Biology')
  await page.getByText('Pink', { exact: true }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Marine Biology' })).toBeVisible()
  await expect(page.locator('.banner')).toHaveClass(/pink/)

  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Delete subject' }).click()
  await expect(page.getByRole('heading', { name: 'Your library is empty' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('link', { name: 'Marine Biology' })).toBeVisible()
})

test('refuses a repeated name and says why', async ({ page }) => {
  await page.goto('./')
  await add(page, 'Biology')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByLabel('Name').fill('biology')
  await page.getByRole('button', { name: 'Add subject' }).click()
  await expect(page.getByRole('alert')).toHaveText('You already have a subject called biology.')
})

test('changing the order is remembered', async ({ page }) => {
  await page.goto('./')
  await add(page, 'Biology')
  await add(page, 'Economics')
  await page.goto('./#/library')
  await page.getByRole('button', { name: 'Change order' }).click()
  await page.getByRole('button', { name: 'Move Economics earlier' }).click()
  await expect(page.locator('.subjects b')).toHaveText(['Economics', 'Biology'])
  await page.reload()
  await expect(page.locator('.subjects b')).toHaveText(['Economics', 'Biology'])
})

test('switching theme is remembered and keeps subjects', async ({ page }) => {
  await page.goto('./')
  await add(page, 'Biology')
  await page.goto('./#/settings')
  await page.getByLabel('Handmade').check({ force: true })
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'handmade')
  await page.goto('./#/library')
  await expect(page.getByRole('link', { name: 'Biology' })).toBeVisible()
})
