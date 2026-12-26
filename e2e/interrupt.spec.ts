import { expect, test } from './test'
import { biology, pdf } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

test('closing the app while a file is being read does not break the file', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Biology')
  // Adding the file works as usual. Reading it, which the app marks in its storage, only stops as the page goes away.
  await page.evaluate(() => {
    const real = Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer = function () {
      if (!localStorage.getItem('claynotes-reading')) return real.call(this)
      document.documentElement.dataset.reading = ''
      return new Promise((_, no) => addEventListener('pagehide', () => no(new Error('Stopped'))))
    }
  })
  await addFiles(page, [file('Leaves.pdf', pdf([{ title: 'Photosynthesis', text: biology }]))], 'Biology')
  await expect(page.locator('html[data-reading]')).toBeAttached()
  // Browsers differ in how much still runs while a page closes, so the signal is sent first, with time to do harm.
  await page.evaluate(async () => {
    dispatchEvent(new Event('pagehide'))
    await new Promise((done) => setTimeout(done, 300))
  })
  await page.reload()
  await page.getByRole('link', { name: 'Leaves' }).click()
  await expect(page.getByRole('button', { name: 'What is photosynthesis?' })).toBeVisible()
})

test('a reader that fails to load gets a second try, and the file is never called damaged', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Biology')
  await page.evaluate(() => {
    const real = Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer = function () {
      if (!localStorage.getItem('claynotes-reading') || document.documentElement.dataset.stopped) return real.call(this)
      document.documentElement.dataset.stopped = 'yes'
      return Promise.reject(new TypeError('Importing a module script failed.'))
    }
  })
  await addFiles(page, [file('Leaves.pdf', pdf([{ title: 'Photosynthesis', text: biology }]))], 'Biology')
  await expect(page.locator('html[data-stopped]')).toBeAttached()
  await page.getByRole('link', { name: 'Leaves' }).click()
  // The second try waits a moment first.
  await expect(page.getByRole('button', { name: 'What is photosynthesis?' })).toBeVisible({ timeout: 15_000 })
})
