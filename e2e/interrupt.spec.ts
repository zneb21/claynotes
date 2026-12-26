import { expect, test } from '@playwright/test'
import { biology, pdf } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

test('closing the app while a file is being read does not break the file', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Biology')
  // Opening the file is fine the first time, to add it. The second time is the reading, which only stops as the page goes away.
  await page.evaluate(() => {
    const real = Blob.prototype.arrayBuffer
    let opened = 0
    Blob.prototype.arrayBuffer = function () {
      if (++opened === 1) return real.call(this)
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
