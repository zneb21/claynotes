import type { Card } from '../../data/db'

export const ratings = { 1: 'Forgot', 2: 'Hard', 3: 'Good', 4: 'Easy' } as const
export type RatingValue = keyof typeof ratings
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

/** How long until the card would come back, in milliseconds, for each of the four answers. */
export async function previewReview(card: Schedule, time = Date.now()): Promise<Record<RatingValue, number>> {
  const list = await Promise.all(([1, 2, 3, 4] as const).map(async (r) => [r, (await nextReview(card, r, time)).due - time] as const))
  return Object.fromEntries(list) as Record<RatingValue, number>
}

export function wait(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.round(hours / 24)
  return days < 31 ? `${days} day${days === 1 ? '' : 's'}` : days < 365 ? `${Math.round(days / 30)} mo` : `${(days / 365).toFixed(1)} yr`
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
