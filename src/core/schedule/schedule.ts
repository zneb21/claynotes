import type { Card } from '../../data/db'

/** 1 is "Still learning" and 3 is "I knew it". Reviews from older versions can also hold 2 (hard) and 4 (easy). */
export type RatingValue = 1 | 2 | 3 | 4
type Schedule = Pick<Card, 'due' | 'memory'>

let ready: ReturnType<typeof load> | undefined
async function load() {
  const { DefaultScheduler } = await import('ts-fsrs')
  return DefaultScheduler()
}
const scheduler = () => (ready ??= load())

type Engine = Awaited<ReturnType<typeof load>>
type EngineCard = ReturnType<Engine['newCard']>
const dates = ['dueAt', 'lastReviewAt']

/** The scheduler works with dates. Plain numbers survive backups. */
const pack = (card: EngineCard): Schedule => ({
  due: card.dueAt.getTime(),
  memory: Object.fromEntries(Object.entries(card).flatMap(([k, v]) => (v instanceof Date ? [[k, v.getTime()]] : typeof v === 'number' || typeof v === 'string' ? [[k, v]] : []))),
})
const unpack = (engine: Engine, { memory }: Schedule, now: Date): EngineCard =>
  memory.dueAt ? ({ lastReviewAt: null, ...Object.fromEntries(Object.entries(memory).map(([k, v]) => [k, dates.includes(k) ? new Date(v) : v])) } as unknown as EngineCard) : engine.newCard({ now })

export async function nextReview(card: Schedule, rating: RatingValue, time = Date.now()): Promise<Schedule> {
  const engine = await scheduler()
  const now = new Date(time)
  return pack(engine.review({ card: unpack(engine, card, now), grade: rating as never, now }).card)
}

export const NEW_PER_DAY = 20
type Reviewed = { cardId: string; createdAt: number }

/** Cards to study now: everything due, plus a few new ones so a big upload never buries you. */
export function dueCards<T extends Card>(cards: T[], reviews: Reviewed[], now = Date.now()): T[] {
  const today = new Date(now).setHours(0, 0, 0, 0)
  const first = new Map<string, number>()
  for (const r of reviews) first.set(r.cardId, Math.min(first.get(r.cardId) ?? Infinity, r.createdAt))
  const started = [...first.values()].filter((t) => t >= today).length
  const seen = cards.filter((c) => c.memory.dueAt && c.due <= now).sort((a, b) => a.due - b.due)
  const fresh = cards.filter((c) => !c.memory.dueAt).sort((a, b) => a.createdAt - b.createdAt)
  return [...seen, ...fresh.slice(0, Math.max(0, NEW_PER_DAY - started))]
}
