import { contentWords, isStop, seeded, sentences, shuffle, stem, words } from '../text'
import { checkQuestion, normalize } from './checks'
import type { Draft, DraftNote, DraftItem, SourcePart } from './types'

/**
 * Writes notes and questions from the text alone, with no AI model. It only ever uses the
 * file's own sentences, so it can be plain but it does not invent facts.
 */

type Fact = { sentence: string; part: number; order: number; topic: string; score: number; term: string; article: string; meaning: string }

const skipTitles = /^(agenda|outline|contents|table of contents|references?|bibliography|sources|thank you.*|questions?\??|q ?& ?a|the end|objectives?|learning (objectives|outcomes)|acknowledge?ments?|index|sanggunian|salamat.*)$/i
const cues = /\b(because|therefore|which is why|so that|important|main|must|always|never|causes?|results? in|leads? to|unlike|whereas|however|called|known as|dahil|kaya|mahalaga|tinatawag)\b/i
const filipino = /\b(ang|mga|ay|ng|sa)\b/gi
const isFilipino = (text: string) => (text.match(filipino)?.length ?? 0) > words(text).length * 0.12

const cleanTitle = (t: string) => t.replace(/\s*\((cont(inued|\.|'d)?|\d+(\s*(of|\/)\s*\d+)?)\)\s*$/i, '').replace(/^\d+(\.\d+)*[.)]?\s+/, '').trim()

/** Words so general that asking for them teaches nothing. */
const general = new Set('process part thing number amount type kind way time example form stage step person people group area place set case fact idea result use problem course day week year unit work level side end line point name word order bagay paraan uri bahagi'.split(' '))
const beforeNoun = /^(the|an?|of|each|every|this|these|into|from|in|by|with|between|called|its|their|ang|mga|ng|sa)$/i

/**
 * Finds nouns without a dictionary: a word that follows "the" or "of" and is not itself
 * describing the next word. "The green light" gives light, never green.
 */
function findNouns(text: string): { word: string; n: number }[] {
  const found = new Map<string, { word: string; n: number; noun: boolean }>()
  const add = (word: string, noun: boolean) => {
    const key = word.toLowerCase().split(' ').map(stem).join(' ')
    const old = found.get(key)
    found.set(key, { word: old?.word ?? word, n: (old?.n ?? 0) + 1, noun: noun || !!old?.noun })
  }
  for (const s of sentences(text)) {
    const tokens = s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*|[.,;:()]/gu) ?? []
    const plain = (w?: string) => !!w && w.length > 3 && /^\p{L}/u.test(w) && !isStop(w)
    tokens.forEach((w, i) => {
      if (!plain(w)) return
      const [before, next] = [tokens[i - 1], tokens[i + 1]]
      const ends = !next || !plain(next)
      add(w, ends && !!before && beforeNoun.test(before))
      if (plain(next)) add(`${w} ${next}`, !plain(tokens[i + 2]) && (!before || !plain(before)))
    })
  }
  const all = [...found.values()].filter((f) => f.noun && f.n >= 2 && !general.has(stem(f.word.toLowerCase())))
  const pairs = all.filter((f) => f.word.includes(' '))
  // "dioxide" adds nothing when the file only ever says "carbon dioxide".
  return all.filter((f) => f.word.includes(' ') || !pairs.some((p) => p.n >= f.n && p.word.toLowerCase().split(' ').map(stem).includes(stem(f.word.toLowerCase()))))
}

/** Names a stretch of text that has no heading: what it defines first, or what it talks about most. */
function nameFor(text: string): string {
  const defined = sentences(text).slice(0, 3).flatMap(defineAll)[0]?.term
  const best = defined ?? findNouns(text).sort((a, b) => b.n * b.word.split(' ').length - a.n * a.word.split(' ').length)[0]?.word
  return best ? upper(best) : 'Main ideas'
}

type Topic = { name: string; parts: SourcePart[]; size: number }

/** Follows the file's own headings, joining short neighbours so that every topic has enough to test. */
export function findTopics(parts: SourcePart[]): Topic[] {
  const topics: Topic[] = []
  for (const part of parts) {
    const title = cleanTitle(part.title)
    if (skipTitles.test(title) || !part.text.trim()) continue
    const last = topics.at(-1)
    if (last && (title ? last.name === title : !!last.name || last.size < 700)) {
      last.parts.push(part)
      last.size += part.text.length
    } else topics.push({ name: title, parts: [part], size: part.text.length })
  }
  const total = topics.reduce((n, t) => n + t.size, 0)
  const most = Math.max(3, Math.min(14, Math.round(total / 600)))
  while (topics.length > 1 && (topics.length > most || topics.some((t) => t.size < 160))) {
    const i = topics.reduce((min, t, at) => (t.size < topics[min]!.size ? at : min), 0)
    const j = i === 0 ? 1 : i === topics.length - 1 || topics[i - 1]!.size <= topics[i + 1]!.size ? i - 1 : i + 1
    const [a, b] = [topics[Math.min(i, j)]!, topics[Math.max(i, j)]!]
    topics.splice(Math.min(i, j), 2, { name: (a.size >= b.size ? a : b).name || a.name || b.name, parts: [...a.parts, ...b.parts], size: a.size + b.size })
  }
  const used = new Set<string>()
  return topics.map((t) => {
    const base = (t.name || nameFor(t.parts.map((p) => p.text).join('\n'))).slice(0, 80)
    let name = base
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} ${n}`
    used.add(name.toLowerCase())
    return { ...t, name }
  })
}

const vague = /^(it|its|this|that|these|those|they|there|here|he|she|we|you|i|one|some|many|most|each|both|which|what|who|when|where|if|as|ito|iyon|sila|siya|another|the (first|second|third|last|rest|other|process|result|reason|following|main|same))\b/i
const T = "[\\p{L}\\p{N}][\\p{L}\\p{N}'’()/-]*(?: [\\p{L}\\p{N}(][\\p{L}\\p{N}'’()/-]*){0,4}?"
const article = '((?:the|an?|ang(?: mga)?)\\s+)?'
/** Each gives the article, the term and the meaning, in the order listed. */
const patterns: [RegExp, 'term' | 'meaning'][] = [
  [new RegExp(`^(.{12,}?),? (?:is|are) (?:also |often |usually )?(?:called|known as|termed) ${article}(${T})[.]?$`, 'iu'), 'meaning'],
  [new RegExp(`^(.{12,}?),? (?:(?:in|through|by|with|from|into) )?an? (?:process|problem|state|condition|method|technique|system|structure) (?:called|known as) ${article}(${T})[.]?$`, 'iu'), 'meaning'],
  [new RegExp(`^${article}(${T}) (?:is|are) (?:defined as |the term for )?((?:an?|the|any|when|how|one of|made|used|small|large|usually)\\b.{10,})$`, 'iu'), 'term'],
  [new RegExp(`^${article}(${T}) (?:refers? to|means?|describes?|consists? of|happens when|occurs when) (.{10,})$`, 'iu'), 'term'],
  [new RegExp(`^(ang (?:mga )?)(${T}) ay (.{12,})$`, 'iu'), 'term'],
  [new RegExp(`^()(${T})\\s*(?::|\\s[–—-])\\s+(.{12,})$`, 'u'), 'term'],
]
type Definition = { term: string; article: string; meaning: string }

export function define(sentence: string): Definition | null {
  for (const [pattern, first] of patterns) {
    const m = sentence.match(pattern)
    if (!m) continue
    const [before = '', term, rest] = (first === 'term' ? [m[1], m[2], m[3]] : [m[2], m[3], m[1]]).map((x) => x?.trim() ?? '') as [string, string, string]
    // The main idea ends where the sentence starts adding another one.
    const meaning = rest.replace(/^(\S+) also /, '$1 ').replace(/^(.{20,}?), (?:and|but) .*$/, '$1').replace(/[.;,]$/, '')
    if (vague.test(term) || general.has(stem(term.toLowerCase())) && first === 'meaning' || contentWords(term).length === 0 || words(term).length > 5) continue
    if (first === 'meaning' && (vague.test(meaning) || /\b(called|known as|it|them)\b/i.test(meaning))) continue
    return { term, article: before.toLowerCase(), meaning }
  }
  return null
}

/** One sentence can define two things: "X is called A, and Y is called B." */
function defineAll(sentence: string): Definition[] {
  const parts = (sentence.match(/\bcalled\b/g)?.length ?? 0) > 1 ? sentence.split(/,? and (?=.*\bcalled\b)|; /) : [sentence]
  return parts.map(define).filter((d) => d !== null)
}

const lower = (s: string) => (/^(?:\p{Lu}\p{Ll}|A |I )/u.test(s) && !/^I\b/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s)
const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1)
const end = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`)
const plural = (term: string) => /[^sui]s$|mga /i.test(term) || /^(stomata|bacteria|data|mitochondria|criteria|phenomena)$/i.test(term)

const whatIs = (f: Pick<Fact, 'term' | 'article'>) =>
  `What ${plural(f.term) && !f.article.startsWith('a') ? 'are' : 'is'} ${f.article && f.article !== 'ang' ? `${f.article} ` : ''}${lower(f.term)}?`

/** Turns a sentence into a question a student could be asked, with its answer. */
function ask(f: Fact, main: string): { question: string; answer: string } {
  const tl = isFilipino(f.sentence)
  if (f.term) return { question: tl ? `Ano ang ${f.term}?` : whatIs(f), answer: end(upper(f.meaning)) }
  const s = f.sentence
  const when = s.match(/^(When|If|As) (.{8,90}?), (?:then )?(.{8,})$/)
  if (when && !vague.test(when[2]!)) return { question: `What happens ${when[1] === 'If' ? 'if' : 'when'} ${when[2]}?`, answer: end(upper(when[3]!)) }
  const why = s.match(/^(.{12,}), which is why (.{8,90})[.]$/)
  if (why) return { question: `Why is it that ${why[2]}?`, answer: end(why[1]!) }
  const because = s.match(/^(.{10,90}?),? because (.{8,})$/)
  if (because && !vague.test(because[1]!)) return { question: `Why is it that ${lower(because[1]!)}?`, answer: end(`Because ${because[2]}`) }
  const does = tl ? null : s.match(new RegExp(`^((?:the|an?) )?${escape(main)} (?:(?:also|usually|often|\\w+ly) )?(\\w+)`, 'iu'))
  if (does && !/^(is|are|was|were|has|have|had|can|could|may|might|must|will|would|should|do|does)$/i.test(does[2]!)) {
    if (plural(main)) return { question: `What do ${(does[1] ?? '').toLowerCase()}${main} do?`, answer: end(s) }
    if (/s$/.test(does[2]!)) return { question: `What does ${(does[1] ?? '').toLowerCase()}${main} do?`, answer: end(s) }
  }
  return { question: tl ? `Ano ang dapat tandaan tungkol sa ${main}?` : `What should you remember about ${main}?`, answer: end(s) }
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const mentions = (text: string, term: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(term)}(?![\\p{L}\\p{N}])`, 'iu').test(text)
const blankOut = (text: string, term: string) => text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(term)}(?![\\p{L}\\p{N}])`, 'giu'), '_____')

function readFacts(topics: Topic[]): Fact[] {
  const frequency = new Map<string, number>()
  for (const t of topics) for (const p of t.parts) for (const w of contentWords(`${p.title} ${p.text}`)) frequency.set(stem(w), (frequency.get(stem(w)) ?? 0) + 1)
  const facts: Fact[] = []
  const seen = new Set<string>()
  for (const t of topics) {
    const heading = new Set(contentWords(t.name).map(stem))
    for (const p of t.parts)
      sentences(p.text).forEach((raw, i) => {
        const sentence = raw.replace(/\s+/g, ' ').trim()
        const found = defineAll(sentence)
        const list = contentWords(sentence)
        const key = normalize(sentence)
        if (seen.has(key) || sentence.length > 420 || sentence.endsWith('?')) return
        if (!found.length && (words(sentence).length < 6 || list.length < 3 || !/[.!]$/.test(sentence))) return
        seen.add(key)
        const weight = list.reduce((n, w) => n + Math.log(1 + (frequency.get(stem(w)) ?? 0)), 0) / (4 + list.length)
        let score = weight + (found.length ? 1.2 : 0) + (cues.test(sentence) ? 0.45 : 0) + (i === 0 ? 0.35 : 0)
        if (list.some((w) => heading.has(stem(w)))) score += 0.3
        if (vague.test(sentence)) score -= 0.6
        if (sentence.length > 260) score -= 0.4
        for (const d of found.length ? found : [{ term: '', article: '', meaning: '' }]) facts.push({ sentence, part: p.n, order: facts.length, topic: t.name, score, ...d })
      })
  }
  return facts
}

/** Words worth testing: terms the file defines or names, then the nouns it keeps coming back to. */
function findTerms(facts: Fact[]): { terms: string[]; named: number } {
  const named = facts.flatMap((f) => [
    ...(f.term ? [f.term] : []),
    ...[...f.sentence.matchAll(/\b(?:called|known as) (?:the |an? )?([\p{L}-]{4,}(?: [\p{L}-]{4,})?)(?=[.,;]|$)/giu)].map((m) => m[1]!),
  ])
  const nouns = findNouns(facts.map((f) => f.sentence).join('\n')).sort((a, b) => b.n - a.n).slice(0, 40).map((n) => n.word)
  const seen = new Set<string>()
  const fresh = (t: string) => {
    const key = words(t).map(stem).join(' ')
    return !!key && !seen.has(key) && !!seen.add(key)
  }
  const first = named.filter(fresh)
  return { terms: [...first, ...nouns.filter(fresh)], named: first.length }
}

const alike = (a: string, b: string) => {
  const [x, y] = [a, b].map((s) => words(s).map(stem).join(' ')) as [string, string]
  return x.includes(y) || y.includes(x)
}

/** Believable wrong answers: other terms from the same file, terms it defines first. */
function pickWrong(answer: string, context: string, terms: string[], named: number, random: () => number): string[] {
  const out: string[] = []
  const options = shuffle(terms, random).filter((t) => !alike(t, answer) && !mentions(context, t))
  const size = words(answer).length
  const rank = (t: string) => (terms.indexOf(t) < named ? 0 : 1.5) + Math.abs(words(t).length - size) + (plural(t) === plural(answer) ? 0 : 1)
  options.sort((a, b) => rank(a) - rank(b))
  for (const t of options) if (out.length < 3 && !out.some((o) => alike(o, t))) out.push(lower(t))
  return out
}

export function writeWithRules(parts: SourcePart[]): Draft {
  const topics = findTopics(parts)
  const facts = readFacts(topics)
  const { terms, named } = findTerms(facts)
  const random = seeded(parts.map((p) => p.text.length).join())
  const notes: DraftNote[] = []
  const items: DraftItem[] = []

  for (const t of topics) {
    const ranked = facts.filter((f) => f.topic === t.name).sort((a, b) => b.score - a.score)
    const keep = ranked.slice(0, Math.max(3, Math.min(10, Math.round(t.size / 220))))
    const inText = (f: Fact) => terms.filter((term) => mentions(f.sentence, term))
    const cards = new Map<string, DraftNote>()
    keep.forEach((f, rank) => {
      const found = inText(f)
      const at = (x: string) => f.sentence.toLowerCase().indexOf(x.toLowerCase())
      const main = lower([...found].sort((a, b) => at(a) - at(b) || b.length - a.length)[0] ?? t.name)
      const { question, answer } = ask(f, main)
      const level = rank < Math.ceil(keep.length * 0.4) ? 1 : rank < Math.ceil(keep.length * 0.75) ? 2 : 3
      const same = cards.get(question)
      if (same) {
        // Two facts about one thing read better as one note.
        if (same.answer.length + answer.length < 380 && !same.answer.includes(answer)) same.answer += ` ${answer}`
        return
      }
      cards.set(question, { topic: t.name, question, answer, terms: found.filter((x) => mentions(answer, x)).slice(0, 4), part: f.part, level, order: f.order })
    })
    notes.push(...[...cards.values()].sort((a, b) => a.order - b.order))
  }

  const defined = facts.filter((f) => f.term && !mentions(f.meaning, f.term))
  const base = (f: Fact) => ({ topic: f.topic, part: f.part, quote: f.sentence, explanation: f.sentence, accept: [] as string[] })
  defined.forEach((f, i) => {
    const wrong = pickWrong(f.term, f.meaning, terms, named, random)
    const meaning = f.meaning.length < 220 ? f.meaning : ''
    if (!meaning) return
    if (wrong.length === 3) items.push({ ...base(f), type: 'choice', prompt: `Which term fits this? ${end(upper(meaning))}`, answer: upper(f.term), wrong: wrong.map(upper), difficulty: 1 })
    items.push({ ...base(f), type: 'identify', prompt: `What is this called? ${end(upper(meaning))}`, answer: f.term, wrong, difficulty: 3 })
    const others = shuffle(defined.filter((d) => !alike(d.term, f.term) && d.meaning.length < 160), random).slice(0, 3)
    const swap = others[0]
    if (others.length === 3 && meaning.length < 160)
      items.push({ ...base(f), type: 'choice', prompt: whatIs(f), answer: end(upper(meaning)), wrong: others.map((o) => end(upper(o.meaning))), difficulty: 2 })
    const falseOne = i % 2 === 1 && swap
    items.push({
      ...base(f),
      type: 'truefalse',
      prompt: `${upper(falseOne ? swap.term : f.term)}: ${end(lower(meaning))}`,
      answer: falseOne ? 'False' : 'True',
      wrong: [falseOne ? 'True' : 'False'],
      difficulty: 1,
    })
  })
  for (const f of [...facts].sort((a, b) => b.score - a.score).slice(0, 60)) {
    if (vague.test(f.sentence) || f.sentence.length > 240) continue
    const answer = terms.filter((t) => mentions(f.sentence, t) && !(f.term && alike(t, f.term) && defined.includes(f))).sort((a, b) => Number(terms.indexOf(a) >= named) - Number(terms.indexOf(b) >= named) || b.length - a.length)[0]
    if (!answer) continue
    const shown = f.sentence.match(new RegExp(`(?<![\\p{L}\\p{N}])${escape(answer)}(?![\\p{L}\\p{N}])`, 'iu'))![0]
    const prompt = blankOut(f.sentence, answer)
    const wrong = pickWrong(shown, f.sentence, terms, named, random)
    if (words(prompt).length < 6 || prompt.split('_____').length !== 2) continue
    items.push({ ...base(f), type: 'blank', prompt, answer: shown, wrong, difficulty: 2 })
    if (wrong.length === 3) items.push({ ...base(f), type: 'choice', prompt: `What completes this? ${prompt}`, answer: shown, wrong, difficulty: 1 })
  }

  const all = parts.map((p) => p.text).join('\n')
  const questions = items.filter((q) => q.type !== 'choice' || !checkQuestion({ question: q.prompt, correct: q.answer, wrong: q.wrong, quote: q.quote }, all))
  const lead = [...facts].filter((f) => !vague.test(f.sentence)).sort((a, b) => b.score - b.order * 0.04 - (a.score - a.order * 0.04)).slice(0, 2).sort((a, b) => a.order - b.order)
  return {
    overview: lead.map((f) => end(f.sentence)).join(' ').slice(0, 420),
    topics: Object.fromEntries(topics.flatMap((t) => t.parts.map((p) => [p.n, t.name]))),
    notes,
    questions,
  }
}
