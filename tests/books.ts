import { PDFDocument, StandardFonts, degrees, type PDFFont, type PDFPage } from 'pdf-lib'
import { seeded, shuffle } from '../src/core/text'

/**
 * Makes PDFs laid out like printed textbooks, and says what a reader should find in them. All words were written for
 * this project. The seed changes sizes, fonts, columns, and the order in which the text is stored.
 */

type Section = { title: string; text: string[]; labels: string[]; caption: string }
const chapters: { title: string; sections: Section[] }[] = [
  {
    title: 'How Volcanoes Work',
    sections: [
      { title: 'Where Magma Forms', labels: ['Crust', 'Mantle', 'Magma chamber', 'A', 'B', '100 km', 'Hot'], caption: 'Magma collects in a chamber (orange) under the crust before it moves up.', text: ['Magma is melted rock that lies below the surface of the planet. It forms where the mantle is hot enough to melt, or where water lowers the melting point of the rock. Because magma is lighter than the solid rock around it, it slowly rises through cracks in the crust.', 'Most of the magma never reaches the surface. It cools in place over thousands of years and becomes coarse rock such as granite. The crystals grow large because the cooling is slow.'] },
      { title: 'Types of Eruption', labels: ['Vent', 'Ash', 'Ash', 'Lava flow', 'Cone', '1', '2', 'Side view'], caption: 'Thick magma traps gas, and the pressure is released in an explosion.', text: ['An eruption is the release of magma, gas and ash through a vent. Thin magma lets gas escape easily, so it pours out in calm flows. Thick magma traps the gas until the pressure breaks the rock above it.', 'Shield volcanoes are broad mountains built by many thin flows. Composite volcanoes are steep cones made of layers of ash and hardened lava. The shape of a volcano therefore tells scientists how it has erupted in the past.'] },
      { title: 'Living Near a Volcano', labels: ['Town', 'River', 'Safe zone', 'Mudflow path', 'N', '5 km'], caption: 'A map of danger zones helps people decide where to build.', text: ['People settle near volcanoes because the soil there is rich in minerals. Ash breaks down into nutrients that crops need. However, mudflows can bury a valley within minutes.', 'Scientists watch for small earthquakes, rising ground and changes in gas. These signs often appear days before an eruption. Early warnings have saved many lives.'] },
    ],
  },
  {
    title: 'Money and Prices',
    sections: [
      { title: 'What Money Does', labels: ['Buyer', 'Seller', 'Bank', 'Goods', 'Money', '$', 'Loan'], caption: 'Money moves in a circle between buyers, sellers and banks.', text: ['Money is anything that people widely accept as payment. It serves as a medium of exchange, which means that nobody has to trade goods directly. It also stores value, so a person can sell today and buy much later.', 'Early societies used shells, salt and metal. Coins were easier to count and harder to fake. Paper notes came later, when banks promised to exchange them for gold.'] },
      { title: 'Why Prices Rise', labels: ['P', 'Q', 'P', 'Demand', 'Supply', 'E1', 'E2', '0'], caption: 'When demand moves right, the price rises from the first point to the second.', text: ['Inflation is a general rise in prices over time. It happens when spending grows faster than the supply of goods. Higher costs for fuel or wages can also push prices up.', 'A small amount of inflation is normal in a growing economy. High inflation causes harm because savings lose their value quickly. Central banks respond by raising interest rates, which makes borrowing more expensive.'] },
      { title: 'Saving and Interest', labels: ['Year 1', 'Year 2', 'Year 3', '100', '105', '110.25'], caption: 'Savings grow faster each year because interest earns interest.', text: ['Interest is the price paid for using borrowed money. Banks pay it to savers and charge it to borrowers. The difference between the two rates is how a bank earns most of its income.', 'Compound interest is interest that is added to the savings and then earns interest itself. Over many years this effect becomes very large. Starting early matters more than starting with a large amount.'] },
    ],
  },
  {
    title: 'The Working Heart',
    sections: [
      { title: 'Chambers and Valves', labels: ['Left atrium', 'Right atrium', 'Valve', 'Aorta', 'Ventricle', "3'", 'O2', 'CO2'], caption: 'The heart (seen from the front) has four chambers and four valves.', text: ['The heart is a muscular organ that pumps blood through the body. It has four chambers, two atria above and two ventricles below. Valves between them keep the blood moving in one direction.', 'The left ventricle has the thickest wall because it must push blood to every part of the body. The right ventricle only sends blood to the lungs. A leaking valve makes the heart work harder than it should.'] },
      { title: 'The Heartbeat', labels: ['P', 'QRS', 'T', 'A B C', 'D DE EF FG G', '0.2 s', 'Time'], caption: 'Each wave in the trace (blue line) matches one step of the beat.', text: ['The heartbeat starts in a small group of cells called the sinoatrial node. These cells send out an electrical signal about seventy times a minute. The signal spreads across the atria first, which makes them squeeze.', 'The signal then pauses for a moment before it reaches the ventricles. This pause is important because it gives the ventricles time to fill. An electrocardiogram is a recording of these signals from the surface of the skin.'] },
      { title: 'Blood Pressure', labels: ['120', '80', 'Cuff', 'Artery', 'High', 'Low', 'mmHg'], caption: 'A cuff stops the flow for a moment so that the pressure can be measured.', text: ['Blood pressure is the force of blood against the walls of the arteries. It is highest when the ventricles squeeze and lowest when they rest. For this reason it is always written as two numbers.', 'High blood pressure damages the arteries slowly and often causes no symptoms. Exercise, less salt and enough sleep help to lower it. Doctors advise adults to have it checked every year.'] },
    ],
  },
]

export type Book = { bytes: Uint8Array; title: string; headings: string[]; sentences: string[]; junk: string[] }
type Style = 'wide' | 'two' | 'one'

export async function makeBook(seed: number, style: Style = (['wide', 'two', 'one'] as const)[seed % 3]!): Promise<Book> {
  const random = seeded(`book ${seed}`)
  const between = (a: number, b: number) => a + random() * (b - a)
  const doc = await PDFDocument.create()
  const serif = random() < 0.6
  const body = await doc.embedFont(serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica)
  const italic = await doc.embedFont(serif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique)
  const heavy = await doc.embedFont(StandardFonts.HelveticaBold)
  // Some books set their labels in the letters of the text itself, which makes them harder to tell apart.
  const label = random() < 0.35 ? body : await doc.embedFont(StandardFonts.Helvetica)
  const chapter = chapters[Math.floor(seed / 3) % chapters.length]!
  const size = between(9.5, 11.5)
  const lead = size * between(1.16, 1.4)
  const [W, H] = [between(560, 612), between(740, 792)]
  /** Room outside the page, where printers put their marks. */
  const slug = random() < 0.6 ? 36 : 0
  const small = size * between(0.76, 0.86)
  const number = Math.floor(between(2, 20))
  const gutter = between(15, 26)
  const left = between(44, 60)
  const full = W - left * 2
  const columns = style === 'two' ? [0, 1].map((i) => ({ x: left + i * ((full + gutter) / 2), w: (full - gutter) / 2 })) : style === 'one' ? [{ x: left, w: full }] : [{ x: left + full * 0.34, w: full * 0.66 }]
  const top = H - 74
  const bottom = 70
  const breaks = random() < 0.5
  const justify = random() < 0.6
  const indent = random() < 0.6 ? size * 1.4 : 0
  const headingSize = size * between(1.02, 1.5)
  const mixed = random() < 0.5
  const junk = new Set<string>()

  let ops: (() => void)[] = []
  let page!: PDFPage
  let count = 0
  const say = (text: string, x: number, y: number, s: number, font: PDFFont) => {
    const on = page
    ops.push(() => on.drawText(text, { x: x + slug, y: y + slug, size: s, font }))
  }
  const finish = () => {
    // Layout programs store text in the order it was made, not in the order it is read.
    for (const op of mixed ? shuffle(ops, random) : ops) op()
    ops = []
  }
  const start = () => {
    finish()
    count++
    page = doc.addPage([W + slug * 2, H + slug * 2])
    const n = 157 + count
    say(count % 2 ? `Chapter ${number}  ${chapter.title}` : `Unit ${number + 1}  Science and Society`, left, H - 40, small, label)
    say(String(n), W - left - 16, H - 40, small, label)
    junk.add(`Chapter ${number} ${chapter.title}`).add('Science and Society')
    if (slug) {
      say('Final PDF to printer', W / 2 - 40, H + 14, 9, label)
      say(`abc0${number}933_ch${number}_158-174.indd   ${n}`, 0, -22, 6, label)
      say(`11/18/14   8:0${count % 10} PM`, W - 70, -22, 6, label)
      for (const j of ['Final PDF to printer', '.indd', '11/18/14']) junk.add(j)
    }
    if (count % 3 === 2) page.drawText('Photo by nobody at all', { x: W - 12 + slug, y: 200 + slug, size: 5, font: label, rotate: degrees(90) })
    junk.add('nobody at all')
  }

  const wrap = (text: string, w: number, s: number, font: PDFFont, first = 0) => {
    const lines: string[] = []
    let line = ''
    for (const word of text.split(' ')) {
      const room = w - (lines.length ? 0 : first)
      if (line && font.widthOfTextAtSize(`${line} ${word}`, s) > room) {
        const at = Math.floor(word.length / 2)
        // Never at a hyphen or a name, so there is one right answer.
        if (breaks && /^\p{Ll}{8,}[.,]?$/u.test(word) && font.widthOfTextAtSize(`${line} ${word.slice(0, at)}-`, s) <= room) {
          lines.push(`${line} ${word.slice(0, at)}-`)
          line = word.slice(at)
        } else {
          lines.push(line)
          line = word
        }
      } else line = line ? `${line} ${word}` : word
    }
    return [...lines, line]
  }

  let col = 0
  let y = 0
  const next = () => {
    if (++col >= columns.length) {
      col = 0
      start()
    }
    y = top
  }
  const room = (need: number) => {
    if (y - need < bottom) next()
  }
  const paragraph = (text: string) => {
    const w = columns[0]!.w
    const lines = wrap(text, w, size, body, indent)
    lines.forEach((line, i) => {
      room(lead)
      const { x } = columns[col]!
      y -= lead
      const from = x + (i ? 0 : indent)
      const words = line.split(' ')
      const last = i === lines.length - 1
      const extra = justify && !last ? (w - (from - x) - body.widthOfTextAtSize(line, size)) / Math.max(1, words.length - 1) : 0
      if (!extra) return say(line, from, y, size, body)
      let at = from
      for (const word of words) {
        say(word, at, y, size, body)
        at += body.widthOfTextAtSize(`${word} `, size) + extra
      }
    })
  }
  const figure = (s: Section, id: string) => {
    const side = style === 'wide'
    const h = side ? 150 : 120
    const w = side ? full * 0.3 : columns[0]!.w
    if (!side) room(h + small * 5)
    const x = side ? left : columns[col]!.x
    const from = side ? Math.max(bottom + h + 50, Math.min(top, y + between(0, 60))) : y - 10
    s.labels.forEach((l, i) => {
      say(l, x + 6 + (i % 2) * w * 0.5 + between(0, w * 0.12), from - 10 - i * ((h - 20) / s.labels.length), small * between(0.9, 1.2), label)
      if (l.length > 2 && /[a-z]/.test(l)) junk.add(l)
    })
    let at = from - h
    for (const line of wrap(`Figure ${number}.${id} ${s.caption}`, w, small, label === body ? italic : label)) say(line, x, (at -= small * 1.25), small, label === body ? italic : label)
    junk.add(s.caption.slice(0, 24))
    if (!side) y = at - 16
  }

  start()
  y = top - 34
  say(chapter.title, left, top - 10, size * 2.2, heavy)
  for (const [i, s] of [...chapter.sections, ...chapters[(Math.floor(seed / 3) + 1) % chapters.length]!.sections].entries()) {
    if (style === 'wide') room(230)
    room(headingSize + lead * 4)
    y -= headingSize + (y === top ? 0 : lead * 0.9)
    say(`${number}.${i + 1} ${s.title}`, columns[col]!.x, y, headingSize, heavy)
    y -= 3
    if (style === 'wide') figure(s, String(i + 1))
    paragraph(s.text[0]!)
    if (!indent) y -= lead * 0.5
    if (style !== 'wide') figure(s, String(i + 1))
    paragraph(s.text[1]!)
  }
  finish()
  if (slug && random() < 0.5) for (const p of doc.getPages()) p.setCropBox(slug, slug, W, H)
  const sections = [...chapter.sections, ...chapters[(Math.floor(seed / 3) + 1) % chapters.length]!.sections]
  return {
    bytes: await doc.save(),
    title: chapter.title,
    headings: sections.map((s) => s.title),
    sentences: sections.flatMap((s) => s.text.flatMap((t) => t.split(/(?<=\.) /))),
    junk: [...junk],
  }
}
