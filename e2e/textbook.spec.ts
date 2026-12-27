import { expect, test } from './test'
import { makeBook } from '../tests/books'
import { drawnPptx } from '../tests/fixtures'
import { addFiles, addSubject, file } from './helpers'

test('a printed textbook becomes notes and a reviewer without the clutter around its text', async ({ page }) => {
  await page.goto('./')
  // Put straight into a subject, because a file that sorts itself moves away from where it was first listed.
  await addSubject(page, 'Science')
  await addFiles(page, [file('ch09_final.pdf', Buffer.from((await makeBook(0)).bytes))], 'Science')
  await page.getByRole('link', { name: /ch09_final/ }).first().click()
  await expect(page.getByRole('button', { name: 'What is an eruption?' })).toBeVisible()
  await expect(page.getByText('What Money Does').first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Final PDF to printer')
  await page.getByRole('button', { name: 'Show original' }).click()
  await page.getByRole('button', { name: 'Text', exact: true }).click()
  await page.getByRole('button', { name: 'Full text' }).click()
  await expect(page.locator('.paper h3', { hasText: 'Types of Eruption' })).toBeVisible()
  await expect(page.locator('.paper')).not.toContainText('Magma chamber')
})

test('slides without any layout still give a title and points', async ({ page }) => {
  await page.goto('./')
  // Put straight into a subject, because a file that sorts itself moves away from where it was first listed.
  await addSubject(page, 'Science')
  const slide = (title: string, line: string) => ({ boxes: [{ x: 60, y: 220, w: 600, lines: [line, 'It costs little to run'] }, { x: 300, y: 400, size: 12, lines: ['Blade'] }, { x: 60, y: 20, w: 600, size: 34, lines: [title] }] })
  await addFiles(page, [file('Energy.pptx', await drawnPptx([slide('Wind Power', 'A turbine is a machine that turns wind into electricity'), slide('Solar Power', 'A solar panel is a device that turns light into electricity')]))], 'Science')
  await page.getByRole('link', { name: /Energy/ }).first().click()
  await expect(page.getByRole('button', { name: 'What is a turbine?' })).toBeVisible()
  await expect(page.getByText('Solar Power').first()).toBeVisible()
})

test('files from an earlier version are read again, and what you changed stays', async ({ page }) => {
  await page.goto('./')
  // Put straight into a subject, because a file that sorts itself moves away from where it was first listed.
  await addSubject(page, 'Science')
  await addFiles(page, [file('ch09_final.pdf', Buffer.from((await makeBook(0)).bytes))], 'Science')
  await page.getByRole('link', { name: /ch09_final/ }).first().click()
  await expect(page.getByRole('button', { name: 'What is an eruption?' })).toBeVisible()
  // What an earlier version would have left behind: the marks of the printer in the text and in the notes.
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        indexedDB.open('claynotes').onsuccess = (e) => {
          const db = (e.target as IDBOpenDBRequest).result
          const change = db.transaction(['documents', 'parts', 'notes'], 'readwrite')
          const each = (name: string, edit: (row: Record<string, unknown>, i: number) => void) => {
            let i = 0
            change.objectStore(name).openCursor().onsuccess = (c) => {
              const cursor = (c.target as IDBRequest<IDBCursorWithValue | null>).result
              if (!cursor) return
              const row = cursor.value as Record<string, unknown>
              edit(row, i++)
              cursor.update(row)
              cursor.continue()
            }
          }
          each('documents', (d) => delete d.reader)
          each('parts', (p) => (p.text = 'Final PDF to printer'))
          each('notes', (n, i) => Object.assign(n, i ? { question: `Final PDF to printer ${i}` } : { question: 'My own question?', source: 'you' }))
          change.oncomplete = () => {
            db.close()
            done()
          }
        }
      }),
  )
  await page.reload()
  await expect(page.getByRole('button', { name: 'What is an eruption?' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'My own question?' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Final PDF to printer')
})
