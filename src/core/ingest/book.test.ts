import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { expect, test } from 'vitest'
import { makeBook, type Book } from '../../../tests/books'
import { fromFile, isOutline } from '../print/content'
import { writeWithRules } from '../generate/rules'
import { toItems } from './items'
import { pagesToParts } from './pdfText'

async function read(book: Book) {
  const pdf = await getDocument({ data: book.bytes.slice(), verbosity: 0 }).promise
  const pages = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n)
    pages.push(toItems((await page.getTextContent()).items, page.getViewport({ scale: 1 })))
  }
  return pagesToParts(pages).map((p, i) => ({ ...p, n: i + 1 }))
}

test('printed books keep their sentences and headings, and lose everything around them', async () => {
  let [whole, sentences, found, headings] = [0, 0, 0, 0]
  for (let seed = 0; seed < 30; seed++) {
    const book = await makeBook(seed)
    const text = (await read(book)).map((p) => `${p.title && `# ${p.title}\n`}${p.text}`).join('\n')
    const lines = text.split('\n')
    const heads = lines.filter((l) => l.startsWith('# '))
    sentences += book.sentences.length
    whole += book.sentences.filter((s) => text.includes(s)).length
    headings += book.headings.length
    found += book.headings.filter((h) => heads.some((l) => l.endsWith(h))).length
    // Short labels can also be words in the text, so those only count when they stand alone.
    expect(book.junk.filter((j) => lines.some((l) => l.replace('# ', '') === j) || (j.length > 14 && text.includes(j)))).toEqual([])
    expect(heads.filter((l) => l !== `# ${book.title}` && !book.headings.some((h) => l.endsWith(h)))).toEqual([])
  }
  expect(whole / sentences).toBeGreaterThan(0.99)
  expect(found / headings).toBeGreaterThan(0.99)
})

test('a chapter becomes a reviewer with its own title, sections and terms', async () => {
  const parts = await read(await makeBook(0))
  expect(isOutline(parts)).toBe(false)
  const { notes } = writeWithRules(parts)
  const blocks = fromFile({ name: 'scan001.pdf', parts, notes: notes as never, cards: [] }, 3).map((b) => ('text' in b ? `${b.kind}: ${b.text}` : ''))
  expect(blocks[0]).toBe('title: How Volcanoes Work')
  expect(blocks.filter((b) => b.startsWith('bar'))).toEqual(['Where Magma Forms', 'Types of Eruption', 'Living Near a Volcano', 'What Money Does', 'Why Prices Rise', 'Saving and Interest'].map((t) => `bar: ${t}`))
  expect(blocks[blocks.indexOf('term: Inflation') + 1]).toBe('item: A general rise in prices over time.')
  expect(blocks.join('\n')).not.toMatch(/figure|\.indd|printer|however,/i)
})

test('marks for the printer and text on its side are not part of a page', () => {
  const at = (str: string, x: number, y: number, turned = false) => ({ str, transform: turned ? [0, 9, -9, 0, x, y] : [9, 0, 0, 9, x, y], width: str.length * 4, hasEOL: true, fontName: 'a' })
  const view = { width: 600, height: 800, transform: [1, 0, 0, -1, 0, 800] }
  const seen = toItems([at('Final PDF to printer', 200, 790), at('abc_ch09_158-174.indd', 20, 10), at('165', 150, 10), at('11/18/14 8:05 PM', 500, 10), at('Photo by A. Person', 590, 300, true), at('Cut off', 700, 300), at('The ﬁrst cell', 60, 400), at('12', 60, 60)], view)
  expect(seen.map((i) => i.str)).toEqual(['The first cell', '12'])
})
