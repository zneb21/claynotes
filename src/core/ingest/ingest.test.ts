import { expect, test } from 'vitest'
import { biology, docx, pptx } from '../../../tests/fixtures'
import { readDocx, readPptx } from './office'
import { pagesToParts, type TextItem } from './pdfText'
import { readText } from './sections'
import { kindOf } from './types'

const buffer = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer

test('PowerPoint: keeps slide order, titles and notes, and skips hidden slides and slide numbers', async () => {
  const file = await pptx([
    { title: 'Light reactions', lines: ['Split water & release oxygen'], notes: 'Say this twice.' },
    { title: 'Secret', lines: ['x'], hidden: true },
    { title: 'Calvin cycle', lines: ['Builds sugar', 'Runs in the stroma'] },
  ])
  expect(await readPptx(buffer(file))).toEqual({
    unit: 'slide',
    parts: [
      { title: 'Light reactions', text: 'Split water & release oxygen\nSay this twice.' },
      { title: 'Calvin cycle', text: 'Builds sugar\nRuns in the stroma' },
    ],
  })
})

test('Word: groups text under headings', async () => {
  const file = await docx([
    { style: 'Heading1', text: 'Plants' },
    { style: 'Heading2', text: 'Stomata' },
    { text: 'Pores in the leaf.' },
    { style: 'Heading2', text: 'Roots' },
    { text: 'They take in water.' },
  ])
  expect((await readDocx(buffer(file))).parts).toEqual([
    { title: 'Plants: Stomata', text: 'Pores in the leaf.' },
    { title: 'Roots', text: 'They take in water.' },
  ])
})

test('damaged and old Office files explain themselves', async () => {
  await expect(readPptx(new ArrayBuffer(10))).rejects.toThrow('damaged')
  await expect(readDocx(new Uint8Array([208, 207, 17, 224, 0, 0]).buffer)).rejects.toThrow('older format')
  expect(() => kindOf('notes.doc')).toThrow('.docx')
  expect(() => kindOf('app.exe')).toThrow('cannot read')
  expect(kindOf('Week 1.PDF')).toBe('pdf')
})

test('PDF text: rebuilds paragraphs, finds the title, drops repeating footers', () => {
  const page = (n: number): TextItem[] => {
    const row = (str: string, size: number, y: number) => ({ str, size, x: 60, y, width: str.length * size * 0.5, eol: true })
    return [row(`Topic ${'ABC'[n]}`, 24, 720), row(`${['Light', 'Water', 'Sugar'][n]} is used in the thyla-`, 12, 680), row('koid membranes.', 12, 666), row(`${['First', 'Second', 'Third'][n]} paragraph.`, 12, 620), row(`Lecture, page ${n + 1}`, 9, 40)]
  }
  expect(pagesToParts([page(0), page(1), page(2)])[1]).toEqual({ title: 'Topic B', text: 'Water is used in the thylakoid membranes.\nSecond paragraph.' })
})

test('plain text: finds headings and splits long text', () => {
  expect(readText('# Leaves\nThey are green.\n\nRoots\n\nThey hold the plant.')).toEqual([
    { title: 'Leaves', text: 'They are green.' },
    { title: 'Roots', text: 'They hold the plant.' },
  ])
  expect(readText(Array(6).fill(biology).join('\n\n')).length).toBe(3)
})
