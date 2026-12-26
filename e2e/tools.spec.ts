import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { oneLine, sidesOf } from '../src/core/sides'
import { expect, test, type Page } from './test'

const sizes = [['otter', 1180, 820], ['otter', 820, 1180], ['handmade', 820, 1180], ['handmade', 390, 844]] as const

async function picture(page: Page) {
  const url = await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 900, height: 560 })
    const p = c.getContext('2d')!
    p.fillStyle = '#fff'
    p.fillRect(0, 0, 900, 560)
    p.fillStyle = '#b9dca8'
    p.beginPath()
    p.ellipse(420, 290, 330, 220, 0, 0, 7)
    p.fill()
    p.fillStyle = '#8f6fb0'
    p.beginPath()
    p.arc(400, 300, 80, 0, 7)
    p.fill()
    p.fillStyle = '#222'
    p.font = '700 34px sans-serif'
    p.fillText('Nucleus', 620, 120)
    p.fillText('Cell wall', 60, 60)
    return c.toDataURL('image/png')
  })
  return { name: 'Plant cell.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1]!, 'base64') }
}

for (const [theme, width, height] of sizes)
  test(`match, picture cards, map and scratch paper work in ${theme} at ${width}`, async ({ page }) => {
    test.setTimeout(90_000)
    // Without motion, so colours are measured once a screen has settled and not while it fades in.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.addInitScript(([t, dark]) => {
      localStorage.setItem('claynotes-theme', t!)
      if (dark) localStorage.setItem('claynotes-mode', '"dark"')
    }, [theme, process.env.DARK ?? ''])
    const check = async (name: string) => {
      await page.waitForTimeout(500)
      if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/tool-${theme}-${width}-${name}.png` })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} fits`).toBeLessThanOrEqual(0)
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${name} ${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([])
    }
    await page.goto('./#/today')
    await page.getByRole('button', { name: 'Try a sample' }).click()
    await expect(page.getByRole('link', { name: 'Topic map' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Match game' })).toBeVisible()
    await check('subject')

    // Every front has one partner. The answers are read from the cards themselves.
    const rows = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok, no) => {
        const r = indexedDB.open('claynotes')
        r.onsuccess = () => ok(r.result)
        r.onerror = () => no(r.error)
      })
      const rows = await new Promise<{ front: string; back: string }[]>((ok) => {
        const r = db.transaction('cards').objectStore('cards').getAll()
        r.onsuccess = () => ok(r.result as { front: string; back: string }[])
      })
      db.close()
      return rows
    })
    const pairs = rows.map((c) => [oneLine(sidesOf(c)), c.back] as const)
    await page.getByRole('link', { name: 'Match game' }).click()
    await expect(page.getByRole('group', { name: 'Terms' }).getByRole('button')).toHaveCount(5)
    const fronts = await page.getByRole('group', { name: 'Terms' }).getByRole('button').allInnerTexts()
    const tap = (side: string, text: string) => page.getByRole('group', { name: side }).getByRole('button', { name: text, exact: true }).click()
    const backOf = (front: string) => pairs.find(([f]) => f === front)![1]
    await tap('Terms', fronts[0]!)
    await tap('Definitions', backOf(fronts[1]!))
    await expect(page.getByText('Not a pair. Try again.')).toBeVisible()
    await tap('Terms', fronts[0]!)
    await tap('Definitions', backOf(fronts[0]!))
    await tap('Terms', fronts[1]!)
    await check('match')
    await tap('Definitions', backOf(fronts[1]!))
    for (const f of fronts.slice(2)) {
      await tap('Terms', f)
      await tap('Definitions', backOf(f))
    }
    await expect(page.getByRole('heading', { name: 'All matched' })).toBeVisible()
    await expect(page.getByText('with 1 miss')).toBeVisible()
    await page.getByRole('link', { name: 'Done' }).click()

    await page.getByRole('link', { name: 'Topic map' }).click()
    await expect(page.getByText('Not started').first()).toBeVisible()
    await check('map')
    await page.getByRole('button', { name: 'Quiz me on this' }).click()
    await expect(page.getByText(/^Question 1 of/)).toBeVisible()
    await page.getByRole('button', { name: 'Scratch paper' }).click()
    const paper = page.locator('.scratch canvas')
    const ink = () => paper.evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0))
    const box = (await paper.boundingBox())!
    expect(await ink()).toBe(false)
    await page.mouse.move(box.x + 60, box.y + 60)
    await page.mouse.down()
    for (let i = 1; i < 30; i++) await page.mouse.move(box.x + 60 + i * 8, box.y + 60 + Math.sin(i / 2) * 26)
    await page.mouse.up()
    expect(await ink()).toBe(true)
    await check('scratch')
    await page.getByRole('button', { name: 'Undo' }).click()
    expect(await ink()).toBe(false)
    await page.getByRole('button', { name: 'Close scratch paper' }).click()

    await page.goto('./#/library')
    await page.getByRole('link', { name: /How learning works/ }).click()
    await page.getByRole('button', { name: 'Picture cards' }).click()
    await page.getByLabel('Picture to cover').setInputFiles(await picture(page))
    await expect.poll(() => page.locator('.making img').evaluate((i: HTMLImageElement) => i.complete && i.height > 100)).toBe(true)
    const stage = (await page.locator('.making').boundingBox())!
    const cover = async (x: number, y: number, w: number, h: number) => {
      await page.mouse.move(stage.x + stage.width * x, stage.y + stage.height * y)
      await page.mouse.down()
      await page.mouse.move(stage.x + stage.width * (x + w), stage.y + stage.height * (y + h), { steps: 4 })
      await page.mouse.up()
    }
    await cover(0.67, 0.13, 0.2, 0.12)
    await cover(0.05, 0.03, 0.22, 0.12)
    // The picture must not move while labels are being covered.
    expect(await page.locator('.making').boundingBox()).toEqual(stage)
    await page.getByLabel('What is under cover 1').fill('Nucleus')
    await page.getByLabel('What is under cover 2').fill('Cell wall')
    await page.locator('dialog').evaluate((d) => d.scrollTo(0, 0))
    await check('covers')
    await page.getByRole('button', { name: 'Make 2 cards' }).click()
    await expect(page.getByText('Made 2 picture cards')).toBeVisible()

    // Anki gets every card but the pictures.
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save cards for Anki' }).click()
    const text = await readFile(await (await download).path(), 'utf8')
    expect(text).toContain('#separator:tab')
    expect(text).not.toContain('Cell wall')
    expect(text.trim().split('\n').filter((l) => !l.startsWith('#'))).toHaveLength(pairs.length)
  })

test('a picture card hides its label until it is turned', async ({ page }) => {
  await page.goto('./#/today')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'New subject' }).last().click()
  await page.getByLabel('Name').fill('Botany')
  await page.getByRole('button', { name: 'Add subject' }).click()
  await page.getByRole('button', { name: 'Picture cards' }).click()
  await page.getByLabel('Picture to cover').setInputFiles(await picture(page))
  // Without a mouse: add a cover and move it with the keyboard.
  await page.getByRole('button', { name: 'Add a cover' }).click()
  const cover = page.getByRole('button', { name: /^Cover 1/ })
  const before = await cover.getAttribute('style')
  await cover.press('ArrowRight')
  expect(await cover.getAttribute('style')).not.toBe(before)
  await page.getByLabel('What is under cover 1').fill('Nucleus')
  await page.getByRole('button', { name: 'Make 1 card' }).click()
  await page.getByRole('link', { name: 'Review these cards' }).click()
  await expect(page.locator('.face-front .asked-here')).toHaveText('?')
  if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/tool-card-front.png` })
  await page.getByRole('button', { name: 'Show answer' }).click()
  await expect(page.locator('.flash-back')).toHaveText('Nucleus')
  await page.waitForTimeout(700)
  if (process.env.TOOL_SHOTS) await page.screenshot({ path: `${process.env.TOOL_SHOTS}/tool-card-back.png` })
})
