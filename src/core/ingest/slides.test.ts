import { expect, test } from 'vitest'
import { drawnPptx } from '../../../tests/fixtures'
import { readPptx } from './office'
import { fromScan } from './scan'

const footer = { x: 20, y: 510, size: 10, lines: ['Science 7, Room 12'] }
const read = async (slides: Parameters<typeof drawnPptx>[0]) => {
  const file = await drawnPptx(slides)
  return (await readPptx(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)).parts
}

test('slides without a layout get their title, columns and lists back', async () => {
  const parts = await read([
    // Stored back to front, with the title last.
    { boxes: [footer, { x: 380, y: 150, lines: ['Slow to build', 'Needs much space'] }, { x: 380, y: 118, size: 22, lines: ['Weak points'] }, { x: 40, y: 150, lines: ['Clean', 'Costs little to run'] }, { x: 40, y: 118, size: 22, lines: ['Strong points'] }, { x: 60, y: 20, w: 600, size: 36, lines: ['Wind Power'] }] },
    { boxes: [{ x: 300, y: 250, size: 14, lines: ['Blade'] }, { x: 420, y: 300, size: 14, lines: ['Tower'] }, { x: 350, y: 400, size: 14, lines: ['Gearbox'] }, { x: 40, y: 20, w: 600, size: 32, lines: ['How a Turbine Works'] }, { x: 40, y: 100, w: 640, lines: ['The wind pushes the blades, and the blades turn a shaft that', 'drives a generator.', 'The generator makes electricity.'] }, footer] },
    { boxes: [{ x: 40, y: 20, w: 600, size: 32, lines: ['Kinds'] }, { x: 40, y: 100, w: 600, lines: ['On land', { text: 'Easier to repair', level: 1 }, { text: 'Closer to towns', level: 1 }, 'At sea', { text: 'Stronger wind', level: 1 }] }, footer] },
    { boxes: [{ x: 40, y: 20, w: 600, size: 32, lines: ['Steps'] }, footer], smart: [['Plan', 'Measure the wind'], ['Build', 'Lay the base', 'Raise the tower']] },
  ])
  expect(parts).toEqual([
    { title: 'Wind Power', text: 'Strong points\n- Clean\n- Costs little to run\nWeak points\n- Slow to build\n- Needs much space' },
    { title: 'How a Turbine Works', text: 'The wind pushes the blades, and the blades turn a shaft that drives a generator.\nThe generator makes electricity.' },
    { title: 'Kinds', text: 'On land\n- Easier to repair\n- Closer to towns\nAt sea\n- Stronger wind' },
    { title: 'Steps', text: 'Plan\n- Measure the wind\nBuild\n- Lay the base\n- Raise the tower' },
  ])
})

test('a slide that is only a drawing keeps the names in it', async () => {
  const [part] = await read([{ boxes: [{ x: 40, y: 20, w: 600, size: 32, lines: ['Food Chain'] }, { x: 60, y: 200, lines: ['Grass'] }, { x: 260, y: 200, lines: ['Rabbit'] }, { x: 460, y: 200, lines: ['Fox'] }, { x: 60, y: 300, lines: ['A'] }] }])
  expect(part).toEqual({ title: 'Food Chain', text: 'Grass\nRabbit\nFox' })
})

test('a photo of a page keeps headings, points and text, and drops the labels of its drawings', () => {
  const line = (text: string, rowHeight = 20, confidence = 90) => ({ text: `${text}\n`, confidence, rowAttributes: { rowHeight }, bbox: { x0: 0, x1: 0, y0: 0, y1: rowHeight } })
  const blocks = [[line('Coral Reefs', 34)], [line('A reef is built by tiny animals over thousands of'), line('years, and it shelters a quarter of all sea life.')], [line('Polyp')], [line('~~ |', 20, 12)], [line('e Warm water harms them'), line('e Boats can break them')]].map((lines) => ({ paragraphs: [{ lines }] }))
  expect(fromScan({ confidence: 88, text: '', blocks: blocks as never })).toBe('# Coral Reefs\n\nA reef is built by tiny animals over thousands of\nyears, and it shelters a quarter of all sea life.\n\n- Warm water harms them\n- Boats can break them')
  expect(fromScan({ confidence: 20, text: 'smudge', blocks: null })).toBe('')
})
