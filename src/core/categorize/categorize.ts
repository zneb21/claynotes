import { contentWords, stem } from '../text'

/** Used to suggest a name when none of your subjects fit. Your own files always count for more. */
const common: Record<string, string> = {
  Biology: 'cell organism species gene dna protein enzyme photosynthesis chlorophyll chloroplast mitochondria evolution tissue organ bacteria plant animal ecosystem membrane chromosome mitosis respiration',
  Chemistry: 'atom molecule bond reaction acid base electron ion periodic element compound solution mole stoichiometry oxidation organic catalyst equilibrium isotope chemical',
  Physics: 'force velocity acceleration energy momentum gravity wave electric magnetic circuit quantum newton motion friction voltage current optics thermodynamics',
  Mathematics: 'equation function theorem derivative integral matrix algebra geometry polynomial vector probability calculus variable graph proof limit triangle',
  Economics: 'market demand supply price inflation gdp consumer producer elasticity cost revenue monopoly trade fiscal monetary goods equilibrium surplus shortage',
  Statistics: 'mean median mode variance deviation sample population distribution hypothesis regression correlation probability percentile histogram sampling',
  Business: 'management marketing customer strategy company brand entrepreneur leadership employee organization product stakeholder sales planning',
  Engineering: 'stress strain load beam torque design structural mechanical pressure fluid material manufacturing machine tolerance',
  Geography: 'map climate latitude longitude continent river erosion landform region ocean urban tectonic glacier settlement',
  Philosophy: 'ethics moral reason existence knowledge truth virtue metaphysics socrates plato aristotle kant argument epistemology',
  Anatomy: 'muscle bone skeleton artery vein nerve lung kidney liver spinal joint anterior posterior ventricle skull',
  Religion: 'faith prayer scripture gospel church worship sacred islam christianity buddhism hinduism prophet salvation theology',
  Music: 'melody rhythm harmony chord tempo note scale orchestra composer pitch octave treble song instrument',
  Art: 'painting sculpture canvas artist perspective composition texture hue portrait renaissance impressionism drawing gallery',
  Accounting: 'debit credit ledger asset liability equity balance journal invoice depreciation audit receivable payable statement',
  'Computer Science': 'algorithm process kernel memory operating system thread software program database network compiler code scheduler deadlock data structure variable computer',
  History: 'war empire revolution colonial treaty century king president independence battle movement republic dynasty historical',
  Psychology: 'behavior cognitive memory emotion personality therapy disorder perception motivation conditioning anxiety brain freud learning',
  Nursing: 'patient nursing assessment medication symptom diagnosis infection vital care clinical hospital dose wound',
  Law: 'court contract statute plaintiff defendant constitution liability crime legal judge jurisdiction rights',
  Literature: 'novel poem character theme author narrative metaphor poetry plot literary stanza symbolism',
  Filipino: 'panitikan pangngalan pandiwa tula maikling kuwento nobela wika filipino salita pangungusap tauhan rizal alamat',
  'Araling Panlipunan': 'pamahalaan ekonomiya kasaysayan bansa lipunan himagsikan kolonyalismo digmaan mamamayan pilipinas',
}

type Bag = Map<string, number>

function bag(text: string): Bag {
  const out: Bag = new Map()
  for (const w of contentWords(text)) out.set(stem(w), (out.get(stem(w)) ?? 0) + 1)
  for (const [w, n] of out) out.set(w, 1 + Math.log(n))
  return out
}

function similarity(a: Bag, b: Bag, weight: (w: string) => number) {
  let dot = 0
  let aa = 0
  let bb = 0
  for (const [w, n] of a) {
    const k = weight(w)
    aa += (n * k) ** 2
    dot += n * (b.get(w) ?? 0) * k * k
  }
  for (const [w, n] of b) bb += (n * weight(w)) ** 2
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0
}

export type Subject = { id: string; name: string; texts: string[] }
export type Match = { id: string; suggestion: string }

/** The first line is the file name, which often says the subject outright. */
const guessCommon = (doc: Bag, title: string) =>
  Object.entries(common)
    .map(([name, list]) => {
      const hits = list.split(' ').filter((w) => doc.has(stem(w))).length
      return { name, hits: hits && new RegExp(`\\b${name}\\b`, 'i').test(title) ? hits + 6 : hits }
    })
    .sort((a, b) => b.hits - a.hits)

/**
 * Picks one of your subjects, or suggests a new name, or neither.
 * It learns from corrections because every file you place becomes an example of its subject.
 */
export function categorize(text: string, subjects: Subject[]): Match {
  const doc = bag(text)
  const [first, second] = guessCommon(doc, text.split('\n')[0]!.replaceAll('_', ' '))
  const sure = first!.hits >= 4 && first!.hits >= second!.hits * 1.5
  const suggestion = sure ? first!.name : ''

  const profiles = subjects.map((s) => ({ ...s, bag: bag(s.texts.join('\n')) }))
  const spread = (w: string) => Math.log(1 + (profiles.length + 1) / (1 + profiles.filter((p) => p.bag.has(w)).length))
  const scored = profiles
    .map((p) => {
      let score = similarity(doc, p.bag, spread)
      const name = contentWords(p.name).map(stem)
      if (name.length && name.every((w) => doc.has(w))) score += 0.12
      if (suggestion && p.name.toLowerCase().includes(suggestion.toLowerCase())) score += 0.3
      return { id: p.id, score }
    })
    .sort((a, b) => b.score - a.score)
  const [best, next] = scored
  if (best && best.score >= 0.16 && best.score >= (next?.score ?? 0) * 1.35) return { id: best.id, suggestion: '' }
  const taken = subjects.some((s) => s.name.toLowerCase() === suggestion.toLowerCase())
  return { id: '', suggestion: taken ? '' : suggestion }
}
