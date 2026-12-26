// Times the built app: `pnpm build`, `pnpm preview --port 4180`, then `node e2e/speed.mjs`.
import process from 'node:process'
import { chromium } from '@playwright/test'

const url = process.env.U ?? 'http://localhost:4180/claynotes/'
const slow = Number(process.env.SLOW ?? 1)
const { runnerImport } = await import('vite')
const { module: fx } = await runnerImport(new URL('../tests/fixtures.ts', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const browser = await chromium.launch(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {})
const context = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2 })
// The welcome screen waits for a tap, so it is left out of the timings.
await context.addInitScript(() => location.origin !== 'null' && (localStorage.setItem('claynotes-welcomed', 'yes'), sessionStorage.setItem('claynotes-open', 'yes')))
const page = await context.newPage()
const out = {}
const mid = (list) => Math.round([...list].sort((a, b) => a - b)[Math.floor(list.length / 2)])
const throttle = async (p) => (await context.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow })

await page.goto(url)
await page.getByText('Ready offline').waitFor({ timeout: 45_000 })
await throttle(page)

// 30 pages of different text
const texts = [fx.biology, fx.economics, fx.computing]
const pages = Array.from({ length: 30 }, (_, i) => ({ title: `Topic ${i + 1}`, text: texts[i % 3].replace(/\. /g, ` in case ${i + 1}. `) }))
await page.getByRole('button', { name: 'Add', exact: true }).click()
await page.getByLabel('Files to add').setInputFiles([{ name: 'Thirty.pdf', mimeType: 'application/pdf', buffer: fx.pdf(pages) }])
let start = Date.now()
await page.goto(`${url}#/library`)
await page.getByText('PDF · 30 pages').waitFor({ timeout: 60_000 })
out['30-page PDF to notes'] = Date.now() - start

// 1,000 more cards and 2,000 answers
await page.evaluate(async () => {
  const db = await new Promise((done) => (indexedDB.open('claynotes').onsuccess = (e) => done(e.target.result)))
  const read = (name) => new Promise((done) => (db.transaction(name).objectStore(name).getAll().onsuccess = (e) => done(e.target.result)))
  const [card] = await read('cards')
  const questions = await read('questions')
  const tx = db.transaction(['cards', 'answers', 'attempts'], 'readwrite')
  for (let i = 0; i < 1000; i++) tx.objectStore('cards').put({ ...card, id: `speed-${i}`, front: `Card number ${i}`, back: `The answer to number ${i} is short.` })
  for (let i = 0; i < 2000; i++) {
    const q = questions[i % questions.length]
    tx.objectStore('answers').put({ id: `speed-${i}`, attemptId: `speed-${i % 100}`, questionId: q.id, documentId: q.documentId, topic: q.topic, given: '', correct: i % 3 ? 1 : 0, skipped: 0, sure: i % 2, createdAt: Date.now() - i * 3_600_000, updatedAt: Date.now(), deletedAt: 0 })
  }
  for (let i = 0; i < 100; i++) {
    const createdAt = Date.now() - i * 86_400_000
    tx.objectStore('attempts').put({ id: `speed-${i}`, title: 'Everything', mode: 'practice', documentIds: [], total: 20, correct: 13, seconds: 60, createdAt, updatedAt: createdAt, deletedAt: 0 })
  }
  await new Promise((done) => (tx.oncomplete = done))
})

await context.setOffline(true)
const opens = []
for (let i = 0; i < 5; i++) {
  const fresh = await context.newPage()
  await throttle(fresh)
  start = Date.now()
  await fresh.goto(url)
  await fresh.getByText('to go').waitFor()
  opens.push(Date.now() - start)
  await fresh.close()
}
out['open offline'] = mid(opens)

/** From the tap until the next screen is drawn. */
const go = (path, selector) =>
  page.evaluate(
    ([path, selector]) =>
      new Promise((done, fail) => {
        setTimeout(() => fail(new Error(`${path} never showed ${selector}`)), 8000)
        const start = performance.now()
        const look = () => (document.querySelector(selector) ? requestAnimationFrame(() => done(performance.now() - start)) : requestAnimationFrame(look))
        location.hash = path
        requestAnimationFrame(look)
      }),
    [path, selector],
  )
const screens = { today: '.board .say h1', library: '.files li', quiz: '.pills', progress: '.scores', settings: '.themes' }
for (const [name, selector] of Object.entries(screens)) {
  const times = []
  for (let i = 0; i < 5; i++) {
    await go(name === 'settings' ? '#/quiz' : '#/settings', name === 'settings' ? '.pills' : '.themes')
    times.push(await go(`#/${name}`, selector))
  }
  out[`show ${name}`] = mid(times)
}
await go('#/cards/due', '.deck')
await page.getByRole('button', { name: 'Show answer' }).waitFor()
out['flip a card'] = await page.evaluate(
  () =>
    new Promise((done) => {
      const start = performance.now()
      const look = () => (document.querySelector('.rates') ? requestAnimationFrame(() => done(Math.round(performance.now() - start))) : requestAnimationFrame(look))
      ;[...document.querySelectorAll('.go')].find((b) => b.textContent === 'Show answer').click()
      look()
    }),
)
await go('#/search', '.search input')
await page.waitForTimeout(500 * slow)
const finds = []
for (const q of ['number 999', 'equilibrium', 'number 42']) {
  finds.push(
    await page.evaluate(
      (q) =>
        new Promise((done) => {
          const input = document.querySelector('.search input')
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, q)
          const start = performance.now()
          const watch = new MutationObserver(() => {
            if (![...document.querySelectorAll('.hits mark')].some((m) => q.toLowerCase().includes(m.textContent.toLowerCase()))) return
            watch.disconnect()
            requestAnimationFrame(() => done(performance.now() - start))
          })
          watch.observe(document.querySelector('.page'), { subtree: true, childList: true, characterData: true })
          input.dispatchEvent(new Event('input', { bubbles: true }))
        }),
      q,
    ),
  )
}
out['search 1,000 cards'] = mid(finds)
console.log(JSON.stringify({ slow, ...out }, null, 1))
await browser.close()
