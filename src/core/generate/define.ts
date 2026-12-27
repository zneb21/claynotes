import { contentWords, stem, words } from '../text'

/** Words so general that asking for them teaches nothing. */
export const general = new Set('process part thing number amount type kind way time example form stage step person people group area place set case fact idea result use problem course day week year unit work level side end line point name word order bagay paraan uri bahagi'.split(' '))

/** Openings that lean on the sentence before them. */
export const vague = /^(it|its|this|that|these|those|they|there|here|he|she|we|you|i|one|some|many|most|each|both|which|what|who|when|where|if|as|ito|iyon|for this reason|because of (?:this|that|these)|in this (?:way|case)|sila|siya|another|the (first|second|third|last|rest|other|process|result|reason|following|main|same))\b/i
const T = "[\\p{L}\\p{N}][\\p{L}\\p{N}'’()/-]*(?: [\\p{L}\\p{N}(][\\p{L}\\p{N}'’()/-]*){0,4}?"
const article = '((?:the|an?|ang(?: mga)?)\\s+)?'
/** Each gives the article, the term and the meaning, in the order listed. */
const patterns: [RegExp, 'term' | 'meaning'][] = [
  [new RegExp(`^(.{12,}?),? (?:is|are) (?:also |often |usually )?(?:called|known as|termed) ${article}(${T})[.]?$`, 'iu'), 'meaning'],
  [new RegExp(`^(.{12,}?),? (?:(?:in|through|by|with|from|into) )?an? (?:process|problem|state|condition|method|technique|system|structure) (?:called|known as) ${article}(${T})[.]?$`, 'iu'), 'meaning'],
  [new RegExp(`^${article}(${T}) (?:is|are) (?:defined as |the term for )?((?:an?|the|any|when|how|one of|made|used|small|large|usually|(?:\\p{L}+ ){1,3}(?:that|which|who|where))\\b.{10,})$`, 'iu'), 'term'],
  [new RegExp(`^${article}(${T}) (?:refers? to|means?|describes?|consists? of|happens when|occurs when) (.{10,})$`, 'iu'), 'term'],
  [new RegExp(`^(ang (?:mga )?)(${T}) ay (.{12,})$`, 'iu'), 'term'],
  [new RegExp(`^()(${T})\\s*(?::|\\s[–—-])\\s+(.{12,})$`, 'u'), 'term'],
]
/** "The difference between the two rates is how..." says something about a thing, and does not name one. */
const about = /^(?:main |only |real |total )?(?:differences?|shape|purpose|role|number|amount|causes?|effects?|results?|aim|goal|functions?|reasons?|types?|kinds?|size|length|rest|part|end|start|beginning|importance|advantages?|disadvantages?|examples?|problem|way|idea|key|answer|sum|majority|name|first|second|third|next|last|best|most|same|other|two|three|four)\b/i
export type Definition = { term: string; article: string; meaning: string }

export function define(sentence: string): Definition | null {
  for (const [pattern, first] of patterns) {
    const m = sentence.match(pattern)
    if (!m) continue
    const [before = '', term, rest] = (first === 'term' ? [m[1], m[2], m[3]] : [m[2], m[3], m[1]]).map((x) => x?.trim() ?? '') as [string, string, string]
    // The main idea ends where the sentence starts adding another one.
    const meaning = rest.replace(/^(\S+) also /, '$1 ').replace(/^(.{20,}?), (?:and|but) .*$/, '$1').replace(/[.;,]$/, '')
    if (vague.test(term) || about.test(term) || general.has(stem(term.toLowerCase())) && first === 'meaning' || contentWords(term).length === 0 || words(term).length > 5) continue
    if (first === 'meaning' && (vague.test(meaning) || /\b(called|known as|it|them)\b/i.test(meaning))) continue
    return { term, article: before.toLowerCase(), meaning }
  }
  return null
}
