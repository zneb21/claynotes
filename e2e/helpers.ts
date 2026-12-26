import { expect, type Page } from '@playwright/test'

export async function addSubject(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'New subject' }).last().click()
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Add subject' }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
}

export type Upload = { name: string; mimeType: string; buffer: Buffer }
export const file = (name: string, buffer: Buffer | string): Upload => ({ name, mimeType: '', buffer: Buffer.from(buffer) })

/** Adds files, sorted automatically unless a subject is given. */
export async function addFiles(page: Page, files: Upload[], subject?: string) {
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  if (subject) await page.getByLabel('Put it in').selectOption(subject)
  await page.getByLabel('Files to add').setInputFiles(files)
}
