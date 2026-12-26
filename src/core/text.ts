const english =
  'a about above after again all also although always am among an and another any are as at back be because been before being below between both but by can cannot could did do does doing done down during each either enough etc even ever every few first for from further get gets give given go goes had has have having he her here hers him his how however i if in into is it its itself just keep kept known last least less let like likely made mainly make makes many may me might more most much must my near need never new next no nor not now of off often on once one only or other others our out over own page part per place put quite rather same say see seen several shall she should show since slide so some such take than that the their them then there these they this those though three through thus to together too two under until up upon us use used uses using usually very was way we well were what when where whether which while who whose why will with within without would yes yet you your'
const filipino =
  'ako aking alin ang ano anong at ating ay ayon ba bakit bagay bago bawat dahil dapat din dito diyan doon gayundin habang hanggang hindi ibang iba ikaw ilan ilang ito itong iyon iyong ka kami kanila kanilang kanya kanyang kapag karamihan kasama katulad kaya kayo ko kung lahat lamang lang lalo mga maaari maaaring marami maraming may mayroon mula muna na nang nasa natin ng ngayon ngunit ni nila nito niya noon pa pag pagkatapos pala para patungo pero pinaka po rin sa saan sapagkat sila sina sino siya subalit tayo tulad tungkol tuwing upang wala walang yung'
const stop = new Set(`${english} ${filipino}`.split(' '))

export const isStop = (word: string) => stop.has(word.toLowerCase())

export const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []

export const contentWords = (text: string) => words(text).filter((w) => w.length > 2 && !stop.has(w) && !/^\d+$/.test(w))

/** Folds simple plurals together so "enzymes" and "enzyme" count as one. */
export const stem = (word: string) =>
  word.length > 4 ? word.replace(/ies$/, 'y').replace(/(ss|us|is)$|s$/, (_, keep: string | undefined) => keep ?? '') : word

const abbreviations = /(?:\b(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|fig|no|vol|pp|approx|e\.g|i\.e|al|gng|bb)|\b\p{Lu})\.$/iu

export function sentences(text: string): string[] {
  const out: string[] = []
  for (const block of text.split(/\n+/)) {
    let current = ''
    for (const piece of block.trim().split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[\p{Lu}\p{N}])/u)) {
      current = current ? `${current} ${piece}` : piece
      if (abbreviations.test(current)) continue
      if (current) out.push(current)
      current = ''
    }
    if (current) out.push(current)
  }
  return out
}

/** Small, repeatable shuffling: the same seed always gives the same order. */
export function seeded(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}
