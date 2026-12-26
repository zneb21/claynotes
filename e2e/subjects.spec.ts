import { expect, test } from '@playwright/test'
import { addSubject as add } from './helpers'

test('add, edit, delete and undo a subject', async ({ page }) => {
  await page.goto('./')
  await add(page, 'Biology')
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Name').fill('Marine Biology')
  await page.getByRole('radio', { name: 'Pink' }).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Marine Biology' })).toBeVisible()
  await expect(page.locator('header.banner')).toHaveClass(/pink/)

  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Delete subject' }).click()
  await expect(page.getByRole('heading', { name: 'Your library is empty' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('link', { name: 'Marine Biology' })).toBeVisible()
})

test('any colour, any icon and your own picture', async ({ page }) => {
  await page.goto('./')
  await add(page, 'Music')
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Any colour').fill('#123456')
  await page.getByLabel('Find an icon').fill('guitar')
  await page.getByRole('radio', { name: 'Guitar' }).check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('header.banner')).toHaveCSS('background-color', 'rgb(18, 52, 86)')
  await expect(page.locator('header.banner h1')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.locator('header.banner img')).toHaveAttribute('src', /guitar/)

  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Upload a picture').setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('no') })
  await expect(page.getByRole('alert').last()).toContainText('could not be opened')
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 900
    c.height = 600
    c.getContext('2d')!.fillRect(0, 0, 900, 600)
    return c.toDataURL('image/png').split(',')[1]!
  })
  await page.getByLabel('Upload a picture').setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(page.getByRole('button', { name: 'Remove it' })).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  // The dialog closes once the picture is stored.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('header.banner img')).toHaveAttribute('src', /^data:image\/jpeg/)
  expect(await page.locator('header.banner img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(360)
})

test('refuses a repeated name and says why', async ({ page }) => {
  await page.goto('./')
  await add(page, 'Biology')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'New subject' }).last().click()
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
  await expect(page.locator('.subjects a b')).toHaveText(['Economics', 'Biology'])
  await page.reload()
  await expect(page.locator('.subjects a b')).toHaveText(['Economics', 'Biology'])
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

test('Otter pond is the first theme, and replaces one that no longer exists', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('claynotes-theme', 'clay'))
  await page.goto('./#/settings')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'otter')
  await expect(page.getByRole('radio', { name: 'Otter pond' })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Paper and clay' })).toHaveCount(0)
})
