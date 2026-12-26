import { readFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { expect, test } from 'vitest'
import { decompress } from 'wawoff2'
import type { Note } from '../../data/db'
import { pagesToParts, type TextItem } from '../ingest/pdfText'
import { contrast, INK, pageColors } from './colors'
import { fromFile, fromNotes, isOutline, type Block } from './content'
import { layOut, papers, type Look, type Measure } from './layout'
import { makePdf, type FontName } from './pdf'

const item = (str: string, x: number, y: number): TextItem => ({ str, size: 11, x, y, width: str.length * 5, eol: true })
const page = (n: number) =>
  [
    ['A STUDENT', 72], ['Section 2', 72], ['GEO1 - Earth', 72], ['THE LAYERS OF EARTH', 90], ['It can hold', 72], ['- Ice and Steam', 90], [`- Lakes and Rivers ${'abc'[n]}`, 90],
    ['It slowly wears away at', 72], ['- Rocks along the edge of any', 90], ['river bed', 108], ['WATER CYCLE', 90], ['Clouds', 72], ['- Drops that float in the sky', 90], [`Rains ${'xyz'[n]}`, 72], [`- Snows ${'uvw'[n]}`, 90],
  ].map(([text, x], i) => item(text as string, x as number, 700 - i * 13))

test('a reviewer someone already made keeps its headings, terms and points', () => {
  const parts = pagesToParts([page(0), page(1), page(2)], true)
  expect(isOutline(parts)).toBe(true)
  expect(fromFile({ name: 'Earth_Notes.pdf', parts: parts.slice(0, 1), notes: [], cards: [] }, 2)).toEqual([
    { kind: 'title', text: 'Earth Notes' },
    { kind: 'bar', text: 'THE LAYERS OF EARTH' },
    { kind: 'term', text: 'It can hold' },
    { kind: 'item', text: 'Ice and Steam', mark: '-' },
    { kind: 'item', text: 'Lakes and Rivers a', mark: '-' },
    { kind: 'term', text: 'It slowly wears away at' },
    { kind: 'item', text: 'Rocks along the edge of any river bed', mark: '-' },
    { kind: 'bar', text: 'WATER CYCLE' },
    { kind: 'term', text: 'Clouds' },
    { kind: 'item', text: 'Drops that float in the sky', mark: '-' },
    { kind: 'term', text: 'Rains x' },
    { kind: 'item', text: 'Snows u', mark: '-' },
  ])
})

test('a table in a PDF stays a table, and a bold term is not joined to the line above it', () => {
  const at = (str: string, x: number, y: number, font: string, width = str.length * 5): TextItem => ({ str, size: str.trim() ? 11 : 0, x, y, width, eol: false, font })
  const [part] = pagesToParts(
    [[at('A short study of the lives of', 72, 600, 'a'), at('river fish', 72, 587, 'a'), at('Scales', 72, 574, 'b'), at('-', 90, 561, 'a'), at(' ', 95, 561, 'a', 14), at('Plates of “ thin ” bone too', 109, 561, 'a'),
      at('Trout', 100, 534, 'b'), at(' ', 125, 534, 'b', 55), at('Cold /', 180, 534, 'b'), at('Fast water', 168, 521, 'b'), at('Catfish', 95, 508, 'b'), at(' ', 130, 508, 'b', 40), at('Mud', 185, 508, 'b'), at('Next idea', 72, 480, 'b')]],
    true,
  )
  expect(fromFile({ name: 'x', parts: [part!], notes: [], cards: [] }, 2).slice(1)).toEqual([
    { kind: 'item', text: 'A short study of the lives of river fish', mark: '-' },
    { kind: 'term', text: 'Scales' },
    { kind: 'item', text: 'Plates of “thin” bone too', mark: '-' },
    { kind: 'row', cells: ['Trout', 'Cold / Fast water'] },
    { kind: 'row', cells: ['Catfish', 'Mud'] },
    { kind: 'item', text: 'Next idea', mark: '-' },
  ])
})

test('justified text is not a table, and a hyphen Word saved with gaps closes up', () => {
  const at = (str: string, x: number, y: number, width = str.length * 5, size = 11): TextItem => ({ str, size: str.trim() ? size : 0, x, y, width, eol: false, font: 'a' })
  const [part] = pagesToParts(
    [[at('Long opening line of text', 72, 700), at('-', 90, 687), at(' ', 95, 687, 14), at('Counted', 109, 687), at(' ', 154, 687, 40), at('all six', 194, 687), at('kinds of river otter', 109, 674),
      at('-', 90, 661), at(' ', 95, 661, 14), at('Art of the', 109, 661), at(' ', 150, 661, 3), at('self', 153, 661), at(' ', 173, 661, 3), at('-', 176, 661), at(' ', 181, 661, 3), at('taught', 184, 661), at('and horse', 109, 648), at(' ', 154, 648, 3), at('-', 157, 648), at('drawn kind', 109, 635),
      at('RIVERS AND', 80, 600, 70, 14), at('THEIR FISH', 80, 583, 70, 14), at('Eel - a long thin fish', 72, 560)]],
    true,
  )
  expect(part!.text.split('\n')).toEqual(['Long opening line of text', '- Counted all six kinds of river otter', '- Art of the self-taught and horse-drawn kind', '# RIVERS AND THEIR FISH', 'Eel - a long thin fish'])
})

test('files read before this still split a heading from its first line', () => {
  const parts = [{ title: '', text: 'THE LAYERS OF EARTH Earth’s inside has three layers:\n- One\n- Two\n1. First\n2. Second' }]
  expect(fromFile({ name: 'x', parts, notes: [], cards: [] }, 1).map((b) => ('text' in b ? b.text : ''))).toEqual(['X', 'THE LAYERS OF EARTH', 'Earth’s inside has three layers:', 'One', 'Two', 'First', 'Second'])
})

test('slides become sections, and tables stay tables', () => {
  const parts = [{ title: 'Cells', text: 'Smallest unit of life\nNucleus: holds the DNA\nTrout | Cold\nCatfish | Mud' }]
  expect(fromFile({ name: 'Week 1', parts, notes: [], cards: [] }, 2)).toEqual([
    { kind: 'title', text: 'Week 1' },
    { kind: 'bar', text: 'Cells' },
    { kind: 'item', text: 'Smallest unit of life', mark: '-' },
    { kind: 'term', text: 'Nucleus' },
    { kind: 'item', text: 'Holds the DNA', mark: '-' },
    { kind: 'row', cells: ['Trout', 'Cold'] },
    { kind: 'row', cells: ['Catfish', 'Mud'] },
  ])
})

test('notes written as questions print as terms, and Short leaves out the finer points', () => {
  const note = (question: string, answer: string, level: 1 | 2 | 3) => ({ topic: 'Memory', question, answer, level, terms: ['cue'] }) as Note
  const notes = [note('What is encoding?', 'Turning an experience into a memory. It needs a cue.', 1), note('What should you remember about encoding?', 'Attention helps.', 3)]
  expect(fromNotes(notes, 1)).toEqual([
    { kind: 'bar', text: 'Memory' },
    { kind: 'term', text: 'Encoding' },
    { kind: 'item', mark: '-', text: 'Turning an experience into a memory.' },
    { kind: 'item', mark: '-', text: 'It needs a cue.' },
  ])
  expect(fromNotes([note('Why is it that sleep helps?', 'Because the brain replays the day.', 1)], 1)[1]).toEqual({ kind: 'item', mark: '-', text: 'Sleep helps because the brain replays the day.' })
  expect(fromNotes(notes, 3).filter((b) => b.kind === 'term')).toHaveLength(1)
})

test('words stay readable in every subject colour', () => {
  for (const hex of ['#9ed3dc', '#efd993', '#433f63', '#ca6180', '#000000', '#ffffff', '#ffff00', '#808080']) {
    const c = pageColors(hex)
    expect(contrast(c.tint, INK)).toBeGreaterThan(4.5)
    expect(contrast(c.deep, c.pale)).toBeGreaterThan(4.5)
    expect(contrast(c.deep, '#ffffff')).toBeGreaterThan(4.5)
    expect(contrast(c.accent, c.onAccent)).toBeGreaterThan(4.5)
  }
})

/** Pages the way real files mix them: loud names, glued headings, paragraphs in large type, slides and small print. */
const essay = 'Rivers carry water from high ground to the sea. A river is a natural stream of water that flows toward a lake or an ocean. The speed of the water depends on the slope of the land. Fast water carries stones, because it has more energy. Slow water drops mud on the banks. Floods happen when more rain falls than the channel can hold. Farmers use the mud, which is rich in minerals. A delta is a flat area of land that forms where a river meets the sea. Many birds rest there every winter. Towns grew along rivers since boats were the easiest way to travel.'
const mixed = [
  { title: '', text: '# 2.0 RIVERS & LAKES 2.1 MOVING WATER\nTHE WATER CYCLE (WC) – is the path that water takes around the planet.\n- Rain falls on the hills\n- Streams join and grow\nWHERE RIVERS BEGIN\nANNA RIVERA (1901) – mapped the first spring in the hills.\n- She walked for ten days\n- SPRING – a place where water leaves the ground. It is often cold.\nBEN LAKE & CARLA POND showed that rain feeds springs, not the sea.\n- They measured rain' },
  { title: 'Rivers carry water from high ground to the sea. A river is a natural stream of water that flows', text: 'toward a lake or an ocean. The slope sets its speed.\nFigure 2.3 A river bend\n2.2 How Rivers Shape Land\n' + essay },
  { title: '2.3 Lakes', text: `# ${essay}\n- A lake is still\n- A pond is small` },
]

test('every page is built from the same pieces, however the file mixes them', () => {
  const sizes = ([1, 2, 3] as const).map((length) => {
    const blocks = fromFile({ name: 'Rivers.pdf', parts: mixed, notes: [], cards: [] }, length)
    for (const b of blocks) {
      if (b.kind === 'title' || b.kind === 'bar' || b.kind === 'term') expect(b.text.length).toBeLessThan(90)
      if (b.kind === 'text') expect(b.text).toMatch(/:$/)
      if (b.kind === 'item') expect(b.text.length).toBeLessThan(200)
    }
    // Nothing that names something stands alone.
    blocks.forEach((b, i) => {
      if (b.kind === 'term' || b.kind === 'bar') expect(['item', 'row', 'text', ...(b.kind === 'bar' ? ['term'] : [])]).toContain(blocks[i + 1]?.kind)
    })
    return blocks.reduce((n, b) => n + ('text' in b ? b.text.length : 0), 0)
  })
  expect(sizes[0]!).toBeLessThan(sizes[1]! * 0.85)
  expect(sizes[1]!).toBeLessThan(sizes[2]! * 0.85)
  const blocks = fromFile({ name: 'Rivers.pdf', parts: mixed, notes: [], cards: [] }, 3)
  expect(blocks.slice(0, 5)).toEqual([
    { kind: 'title', text: '2.0 Rivers & Lakes' },
    { kind: 'bar', text: '2.1 MOVING WATER' },
    { kind: 'term', text: 'The Water Cycle (WC)' },
    { kind: 'item', mark: '-', text: 'The path that water takes around the planet.' },
    { kind: 'item', mark: '-', text: 'Rain falls on the hills' },
  ])
  const said = blocks.map((b) => ('text' in b ? `${b.kind}: ${b.text}` : ''))
  for (const line of ['term: Anna Rivera (1901)', 'term: Ben Lake & Carla Pond', 'item: Showed that rain feeds springs, not the sea.', 'bar: 2.2 How Rivers Shape Land', 'bar: 2.3 Lakes', 'term: Delta', 'item: A flat area of land that forms where a river meets the sea']) expect(said).toContain(line)
  expect(said.join()).not.toContain('Figure 2.3')
  // Everything a paragraph says is still there when everything is asked for.
  for (const word of ['minerals', 'winter', 'boats', 'channel']) expect(said.join()).toContain(word)
})

test('typed notes keep their headings, terms and lists apart', () => {
  const parts = [
    { title: 'LEAVES AND LIGHT: Chlorophyll', text: '- Green pigment\n- Takes in red light' },
    { title: 'Stomata', text: '- Pores in the leaf' },
    { title: '1. Open by day', text: '2. Close at night' },
  ]
  expect(fromFile({ name: 'My notes.txt', parts, notes: [], cards: [] }, 2).map((b) => ('text' in b ? `${b.kind}: ${b.text}` : ''))).toEqual([
    'title: My notes',
    'bar: LEAVES AND LIGHT',
    'term: Chlorophyll',
    'item: Green pigment',
    'item: Takes in red light',
    'term: Stomata',
    'item: Pores in the leaf',
    'item: Open by day',
    'item: Close at night',
  ])
})

test('a loose line never sits under a term it does not belong to', () => {
  const parts = [{ title: 'Kinds of rock', text: 'Igneous – cooled magma\nLayered – pressed mud\nGranite\nMarble\nMARY STONE mapped the ocean floor' }]
  const said = fromFile({ name: 'lesson.pptx', parts, notes: [], cards: [] }, 3).map((b) => ('text' in b ? `${b.kind}: ${b.text}` : ''))
  expect(said).toEqual(['title: Lesson', 'bar: Kinds of rock', 'item: Granite', 'item: Marble', 'term: Igneous', 'item: Cooled magma', 'term: Layered', 'item: Pressed mud', 'term: Mary Stone', 'item: Mapped the ocean floor'])
})

test('the title of a Word file is not repeated as a term', () => {
  const note = (topic: string, question: string, answer: string) => ({ topic, question, answer, terms: [], level: 1 }) as unknown as Note
  const blocks = fromFile({ name: 'x.docx', parts: [{ title: '', text: 'One long sentence that says something. Another one follows it.' }], notes: [note('The Restless Earth: Volcanoes', 'What is the restless Earth: Volcanoes?', 'Hills can erupt.'), note('Rivers', 'What is a delta?', 'Land at a river mouth.')], cards: [] }, 2)
  expect(blocks.map((b) => ('text' in b ? `${b.kind}: ${b.text}` : ''))).toEqual(['title: The Restless Earth', 'bar: Volcanoes', 'item: Hills can erupt.', 'bar: Rivers', 'term: Delta', 'item: Land at a river mouth.'])
})

test('one leftover point does not get a page of its own', () => {
  const measure = (text: string, _: string, size: number) => text.length * size * 0.5
  const look = { design: 'simple', paper: 'a4', text: 'medium', name: '', course: '' } as const
  const colors = pageColors('#9ed3dc')
  const made = (n: number) => layOut([{ name: 'A', colors, blocks: Array.from({ length: n }, (_, i) => ({ kind: 'item' as const, mark: '-', text: `Point ${i}` })) }], look, measure).length
  let fits = 1
  while (made(fits + 1) === 1) fits++
  // At full size two pages would start sooner, with one line on the second.
  const line = 10.5 * 1.35
  expect(fits * line).toBeGreaterThan((842 - 40 - 53) * 2 * 1.02)
})

test('a paragraph in larger letters than the rest of its page is not a title', () => {
  const lines = (text: string, size: number, y: number) => (text.match(/.{1,60}(?:\s|$)/g) ?? []).map((str, i): TextItem => ({ str: str.trim(), size, x: 72, y: y - i * size * 1.2, width: str.length * size * 0.5, eol: true }))
  const small = 'Small print about the picture above goes here. '.repeat(14)
  const [part] = pagesToParts([[...lines('Lakes', 20, 740), ...lines(essay, 12, 700), ...lines(small, 8, 400)]], true)
  expect(part!.title).toBe('Lakes')
  expect(part!.text).not.toContain('#')
  const [other] = pagesToParts([[...lines(essay, 12, 700), ...lines(small, 8, 400)]], true)
  expect(other!.title).toBe('')
})

const many: Block[] = Array.from({ length: 40 }, (_, i): Block[] => [
  ...(i % 5 ? [] : [{ kind: 'bar' as const, text: `Section number ${i} with a rather long name` }]),
  { kind: 'term', text: `Term ${i}` },
  { kind: 'item', mark: '-', text: `Point ${i} `.repeat((i % 9) + 1).trim() },
  ...(i % 11 ? [] : [{ kind: 'row' as const, cells: ['Trout', 'Lives in fast water'] }, { kind: 'item' as const, mark: '1.', text: 'https://example.com/'.repeat(8) }]),
]).flat()
const rough: Measure = (text, _, size) => text.length * size * 0.5

test('nothing leaves its column, overlaps the footer or gets lost, on any paper', () => {
  for (const design of ['otter', 'simple'] as const)
    for (const paper of Object.keys(papers) as (keyof typeof papers)[])
      for (const text of ['small', 'medium', 'large'] as const) {
        const look: Look = { design, paper, text, name: 'A very long name '.repeat(9), course: 'Section 2' }
        const [width, height] = papers[paper]
        const pages = layOut([{ name: 'Rivers, Lakes and the Creatures in Them', colors: pageColors('#efd993'), blocks: many }], look, rough)
        const words = pages.flatMap((p) => p.flatMap((m) => (m.kind === 'text' ? [m] : [])))
        for (const m of words) {
          expect(m.x).toBeGreaterThanOrEqual(20)
          expect(m.x + rough(m.text, m.face, m.size)).toBeLessThanOrEqual(width - 20)
          expect(m.y).toBeLessThanOrEqual(height - 20)
        }
        // A heading at the foot of a column would name nothing.
        for (const page of pages)
          for (const left of [true, false]) {
            const column = page.flatMap((m) => (m.kind === 'text' && m.x < width / 2 === left && m.y < height - 36 && m.text !== 'You can do this!' ? [m] : []))
            const low = Math.max(...column.map((m) => m.y))
            const foot = column.filter((m) => m.y > low - 2)
            if (column.length > 3 && !foot.some((m) => m.text === 'Trout')) expect(foot.some((m) => m.face === 'body'), `${design} ${paper} ${text}: ${foot.map((m) => m.text).join()}`).toBe(true)
          }
        const all = words.map((m) => m.text).join(' ')
        for (let i = 0; i < 40; i++) expect(all).toContain(`Term ${i}`)
        for (const marks of pages)
          for (const m of marks) if (m.kind === 'box' && m.h > 12) expect(m.y + m.h).toBeLessThan(height - 30)
      }
})

test('the file opens, with every letter in it', { timeout: 30_000 }, async () => {
  const files: Record<FontName, string> = {
    'nunito-600': 'nunito/files/nunito-latin-600-normal', 'nunito-800': 'nunito/files/nunito-latin-800-normal', 'nunito-more': 'nunito/files/nunito-latin-ext-600-normal',
    'grandstander-700': 'grandstander/files/grandstander-latin-700-normal', 'barlow-400': 'barlow/files/barlow-latin-400-normal', 'barlow-700': 'barlow/files/barlow-latin-700-normal', 'lobster-400': 'lobster/files/lobster-latin-400-normal', sans: '',
  }
  const fonts = new Map<FontName, Uint8Array>([['sans', new Uint8Array(readFileSync('node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf'))]])
  // One at a time, because the unpacker reuses its memory.
  for (const [name, path] of Object.entries(files)) if (path) fonts.set(name as FontName, new Uint8Array(await decompress(readFileSync(`node_modules/@fontsource/${path}.woff2`))))
  const load = (name: FontName) => Promise.resolve(fonts.get(name)!)
  for (const design of ['otter', 'simple'] as const) {
    const blocks: Block[] = [{ kind: 'title', text: 'Mga Pangngalan' }, { kind: 'bar', text: 'Piñata' }, { kind: 'item', mark: '-', text: 'Hipo → dama, α ≥ 2, ₱50 and “office” 😀' }]
    const { bytes, pages } = await makePdf([{ name: 'Filipino', colors: pageColors('#fcb7c7'), blocks }, { name: 'Math', colors: pageColors('#433f63'), blocks }], { design, paper: 'a4', text: 'medium', name: '', course: '' }, load)
    expect(pages).toBe(2)
    const pdf = await getDocument({ data: bytes, verbosity: 0 }).promise
    expect(pdf.numPages).toBe(2)
    const { items } = await (await pdf.getPage(1)).getTextContent()
    const text = items.map((i) => ('str' in i ? i.str : '')).join('')
    for (const part of ['→', 'α', '≥', '₱', 'office', 'Filipino']) expect(text).toContain(part)
  }
})
