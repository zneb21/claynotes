import { dayOf, GOAL_DAYS } from '../grade/progress'

const DAY = 86_400_000
/** Noon avoids the hour that daylight saving adds or removes. */
const noon = (date: string) => new Date(`${date}T12:00:00`).getTime()

export type StudyDay = { date: string; topics: string[] }
export const daysUntil = (date: string, today: string) => Math.round((noon(date) - noon(today)) / DAY)

/**
 * Spreads topics over the days before an exam. Each needs recalling on three different days,
 * less the days already done, and the first ones listed come first.
 */
export function planExam(date: string, topics: { name: string; days: number }[], today: string): StudyDay[] {
  const left = daysUntil(date, today)
  if (left < 0) return []
  const length = Math.max(1, left)
  const sessions = Array.from({ length: GOAL_DAYS }, (_, round) => topics.filter((t) => GOAL_DAYS - t.days > round).map((t) => t.name)).flat()
  const plan = Array.from({ length }, (_, i): StudyDay => ({ date: dayOf(noon(today) + i * DAY), topics: [] }))
  sessions.forEach((name, i) => {
    const day = plan[Math.floor((i * length) / sessions.length)]!
    if (!day.topics.includes(name)) day.topics.push(name)
  })
  return plan.filter((d) => d.topics.length)
}

const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n')
const compact = (date: string) => date.replaceAll('-', '')
const next = (date: string) => compact(dayOf(noon(date) + DAY))
/** Calendar files allow 75 bytes on a line, so longer ones continue on the next. */
function fold(line: string) {
  const out: string[] = []
  let now = ''
  for (const c of line) {
    if (new TextEncoder().encode(now + c).length > 73) {
      out.push(now)
      now = ''
    }
    now += c
  }
  return [...out, now].join('\r\n ')
}

export function calendar(exam: { id: string; name: string; date: string }, subject: string, plan: StudyDay[], now = new Date()): string {
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`
  const event = (uid: string, date: string, summary: string, details: string, alarm: string) => [
    'BEGIN:VEVENT',
    `UID:${uid}@claynotes`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${next(date)}`,
    `SUMMARY:${escape(summary)}`,
    ...(details ? [`DESCRIPTION:${escape(details)}`] : []),
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(summary)}`,
    `TRIGGER:${alarm}`,
    'END:VALARM',
    'END:VEVENT',
  ]
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Claynotes//EN',
    ...event(exam.id, exam.date, `${subject}: ${exam.name}`, '', '-PT15H'),
    ...plan.flatMap((d) => event(`${exam.id}-${d.date}`, d.date, `Study ${subject}`, d.topics.join('\n'), 'PT16H')),
    'END:VCALENDAR',
  ]
  return `${lines.map(fold).join('\r\n')}\r\n`
}
