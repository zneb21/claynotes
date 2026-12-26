import { expect, test } from '@playwright/test'
import { scannedPdf } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

const lesson = `<body style="margin:0;background:#fff;color:#111;font:26px/1.6 Georgia;padding:70px;width:860px">
<h1 style="font-size:44px">The water cycle</h1><p>Evaporation is the process that turns liquid water into vapor. Heat from the sun drives it.</p>
<p>Condensation is the process that turns vapor into tiny droplets. These droplets gather into clouds.</p>
<p>Precipitation is water that falls from clouds, such as rain, snow or hail.</p>
<p>Infiltration is the process where water soaks into the soil. Some of it reaches an aquifer.</p></body>`

test('reads photos and scanned pages offline', async ({ page, context }) => {
  test.setTimeout(90_000)
  const paper = await context.newPage()
  await paper.setViewportSize({ width: 1000, height: 1000 })
  await paper.setContent(lesson)
  const [png, jpeg] = [await paper.screenshot(), await paper.screenshot({ type: 'jpeg', quality: 85 })]
  await paper.close()

  await page.goto('./')
  await expect(page.getByText('Ready offline')).toBeVisible({ timeout: 45_000 })
  await context.setOffline(true)
  await addSubject(page, 'Earth science')
  await addFiles(page, [file('Photo.png', png), file('Scan.pdf', scannedPdf(jpeg, 1000, 1000))], 'Earth science')
  for (const name of ['Photo', 'Scan']) {
    await page.getByRole('link', { name: 'Library' }).first().click()
    await page.getByRole('link', { name: /Earth science/ }).click()
    await expect(page.getByRole('link', { name: `${name} ` })).toContainText('1 page', { timeout: 45_000 })
    await page.getByRole('link', { name: `${name} ` }).click()
    await page.getByRole('button', { name: 'What is evaporation?' }).click()
    await expect(page.locator('.ans')).toContainText('liquid water into vapor')
    await page.getByRole('button', { name: 'Show original' }).click()
    await page.getByRole('button', { name: 'Text', exact: true }).click()
    await expect(page.locator('.paper').getByRole('heading', { name: 'The water cycle' })).toBeVisible()
  }
})

test('a recording waits for the listening model and says how to get it', async ({ page }) => {
  await page.goto('./')
  await addSubject(page, 'Lectures')
  await addFiles(page, [file('Week 1.mp3', 'not really audio')], 'Lectures')
  await expect(page.getByText('Recordings need the listening model.')).toBeVisible()
  await page.goto('./#/settings')
  await expect(page.getByRole('heading', { name: 'Recordings' })).toBeVisible()
})
