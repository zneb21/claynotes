/** Words after an answer. They praise the effort and the method, and treat a miss as part of learning. See docs/study-design.md. */
const right = [
  'That is right',
  'You knew that one',
  'Nicely recalled',
  'Yes, exactly',
  'That one is sticking',
  'Spot on',
  'Your studying shows',
  'Clean answer',
  'You pulled that from memory',
  'Locked in',
  'Solid. Keep that pace',
  'That work is paying off',
]
const guessed = ['Good guess, and right', 'Right, and worth another look', 'Your hunch was right', 'You know more than you think', 'Right. Trust that one next time']
const wrong = [
  'Not quite, and that is fine',
  'Close. Read this one again',
  'A miss now helps you remember later',
  'Not this time. You will see it again',
  'This is how it starts to stick',
  'Good try. Here is the answer',
  'Now you know what to work on',
  'Everyone misses this once',
  'Keep going, the next one is yours',
  'Not yet. Yet is the key word',
]
const surprised = ['Not quite. This one comes back first', 'A surprise like this is easy to remember', 'You felt sure, so this is a useful find', 'Good thing you checked. Here is the answer']
const blank = ['Here is the answer', 'Honest answer. Now you have seen it', 'No problem. Learn it now', 'Saying so is how you find the gaps']
const comeback = ['Back on track', 'That is a comeback', 'Shook it off. Well done', 'And you are back']
const milestones: Record<number, string> = {
  3: 'Three in a row',
  5: 'Five in a row. You are warming up',
  7: 'Seven in a row. Great focus',
  10: 'Ten in a row. Outstanding',
  15: 'Fifteen in a row. Unshakeable',
  20: 'Twenty in a row. Take a bow',
}
const remembered = ['Nice recall', 'That one is sticking', 'Good, it comes back later', 'Your memory is doing its job', 'Well remembered', 'One step further from forgetting']
const struggled = ['Hard ones teach the most', 'You got there. That counts', 'Effort like that makes it last', 'It gets easier each time']
const forgot = ['No problem. It comes back in a minute', 'Forgetting is part of learning', 'You will get it on the next round', 'Seen again soon, remembered longer']

const pick = (list: string[], n: number) => list[Math.abs(Math.trunc(n)) % list.length]!

/** How many right answers in a row, counting back from the last one given. */
export function streakOf(answers: boolean[]) {
  const miss = answers.lastIndexOf(false)
  return answers.length - 1 - miss
}

export const bestStreak = (answers: boolean[]) => answers.reduce((s, ok) => ({ now: ok ? s.now + 1 : 0, best: Math.max(s.best, ok ? s.now + 1 : 0) }), { now: 0, best: 0 }).best

export const isMilestone = (streak: number) => streak in milestones

/** `answers` is every result so far, ending with this one. `seed` differs per quiz, so the words do too. */
export function quizCheer({ answers, sure, skipped, seed }: { answers: boolean[]; sure: boolean; skipped: boolean; seed: number }) {
  const n = seed + answers.length
  if (!answers.at(-1)) return pick(skipped ? blank : sure ? surprised : wrong, n)
  const streak = streakOf(answers)
  if (milestones[streak]) return milestones[streak]
  if (streak === 1 && answers.at(-2) === false) return pick(comeback, n)
  return pick(sure ? right : guessed, n)
}

export const cardCheer = (rating: 1 | 2 | 3 | 4, n: number) => pick(rating === 1 ? forgot : rating === 2 ? struggled : remembered, n)

export function resultCheer(score: number) {
  if (score === 100) return 'Perfect. Every single one'
  if (score >= 85) return 'Excellent work'
  if (score >= 70) return 'Strong work, nearly there'
  if (score >= 50) return 'Good progress. Keep it up'
  if (score >= 25) return 'A solid start. Now you know where to look'
  return 'First step done. It only goes up from here'
}
