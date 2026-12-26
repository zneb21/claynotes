import type { Pose } from '../../ui/Mascot'

/** What the tour knows while it runs: the sample subject and the file it opens. */
export type Place = { subject: string; file: string }

export type Step = {
  title: string
  text: string
  pose: Pose
  /** The addresses this step belongs to. Anywhere else, the otter offers to bring you back. */
  on: RegExp
  path: (p: Place) => string
  /** What to point at. When several things match, the light covers all of them. */
  at?: string
  /** The step is finished when this becomes true, so using the real app moves the tour along. */
  until?: () => boolean
  /** A button for steps that only show something. */
  next?: string
  /** Stays small in a corner and lets everything be used. */
  quiet?: boolean
}

const has = (selector: string) => !!document.querySelector(selector)
const at = (pattern: RegExp) => () => pattern.test(location.hash)
const today = () => 'today'
const lecture = (p: Place) => `file/${p.file}`

const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
// An iPad calls itself a Mac, but only the iPad can be touched.
const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** Before the tour: a hello to someone new, and where to find the tour if they would rather not. */
export const HELLO = -1
export const LATER = -2
const hello: Step = { title: 'Nice to meet you!', text: 'I am your study otter. Shall I show you around? It takes about three minutes.', pose: 'wave', on: /^(#\/?(today)?)?$/, path: today, next: 'Show me around' }
const later: Step = {
  title: 'Any time you like',
  text: 'Tap Show me around when you want the tour. You can always find it in Settings.',
  pose: 'peek',
  on: /^(#\/?(today)?)?$/,
  path: today,
  // Today has the button only until you have studied something.
  get at() {
    return has('.board .show-around') ? '.board .show-around' : '.app nav a[href="#/settings"]'
  },
  next: 'Got it',
}
export const stepAt = (n: number): Step | undefined => (n === HELLO ? hello : n === LATER ? later : steps[n])

export const steps: Step[] = [
  { title: 'Hi! I will show you around', text: 'We use the real app with a sample lesson. I point, you tap. It takes about three minutes.', pose: 'wave', on: /^(#\/?(today)?)?$/, path: today, next: 'Let us go' },
  // First, because an iPad may keep the files of the browser and of the Home Screen app apart.
  ...(installed
    ? []
    : [
        {
          title: 'Install Claynotes first',
          text: apple
            ? 'In Safari, tap Share, then Add to Home Screen. Always open it from there, so your files stay in one place.'
            : 'Choose Install or Add to Home Screen in your browser menu. Then it opens like any other app, even offline.',
          pose: 'float' as const,
          on: /^(#\/?(today)?)?$/,
          path: today,
          next: 'Next',
        },
      ]),
  { title: 'Tap Add', text: 'This is where your lectures, slides, photos and recordings go in.', pose: 'wave', on: /^(#\/?(today)?)?$/, path: today, at: '.app nav .plus', until: () => has('dialog[open] .drop') },
  { title: 'Your files go here', text: 'Later you choose your own. For now, I have a sample lesson ready.', pose: 'read', on: /^(#\/?(today)?)?$/, path: today, at: 'dialog[open] .drop', next: 'Use the sample' },
  { title: 'Open a file', text: 'The files were read and put in a subject. Tap the first one.', pose: 'peek', on: /^#\/library\/./, path: (p) => `library/${p.subject}`, at: '.files li:first-child>a', until: at(/^#\/file\//) },
  { title: 'Notes are questions', text: 'Think of the answer first. Then tap the question to check.', pose: 'read', on: /^#\/file\//, path: lecture, at: '.qa:first-of-type li:first-child .q', until: () => has('.qa .ans') },
  { title: 'There is the answer', text: 'It comes from your file, and the button below it opens the exact place.', pose: 'cheer', on: /^#\/file\//, path: lecture, at: '.qa li:has(.ans)', next: 'Next' },
  { title: 'Now test yourself', text: 'Tap Quiz me to make a quiz from this file.', pose: 'read', on: /^#\/file\//, path: lecture, at: '.note-head .go', until: at(/^#\/quiz$/) },
  { title: 'Pick 5 questions', text: 'Short quizzes are easier to do every day.', pose: 'peek', on: /^#\/quiz$/, path: () => 'quiz', at: '.how .even label:has([value="5"])', until: () => document.querySelector<HTMLInputElement>('.how [name=count][value="5"]')?.checked === true },
  { title: 'Start the quiz', text: 'Everything else is already set for you.', pose: 'wave', on: /^#\/quiz$/, path: () => 'quiz', at: '.begin .go', until: at(/^#\/quiz\/run/) },
  { title: 'Answer it', text: 'A guess is fine. Trying is what helps you remember.', pose: 'read', on: /^#\/quiz\/run/, path: () => 'quiz/run', at: '.quiz .ask,.choices,.typed', until: () => has('.feedback .sure') || has('.feedback .say-so') },
  { title: 'Sure, or guessing?', text: 'Be honest. It shows you what you only think you know.', pose: 'oops', on: /^#\/quiz\/run/, path: () => 'quiz/run', at: '.quiz .ask,.choices,.typed,.feedback', until: () => has('.feedback .say-so') },
  { title: 'You always see why', text: 'Right or wrong, there is a reason and a link to your file. Tap Next.', pose: 'cheer', on: /^#\/(quiz\/run|results)/, path: () => 'quiz/run', at: '.feedback', until: () => !has('.feedback .say-so') },
  { title: 'Finish the quiz', text: 'I will wait for you at the end.', pose: 'float', on: /^#\/(quiz\/run|results)/, path: () => 'quiz/run', until: at(/^#\/results/), quiet: true },
  { title: 'Your score', text: 'Below it are the questions you missed and the topics to improve.', pose: 'cheer', on: /^#\/results/, path: () => location.hash.slice(2), at: '.results .hero', next: 'Next' },
  { title: 'Go to Today', text: 'Start here every day. It shows what to study next.', pose: 'wave', on: /^#\/results/, path: () => location.hash.slice(2), at: '.app nav a[href="#/today"]', until: at(/^#\/today/) },
  { title: 'Review your cards', text: 'Flashcards were made from your files too. Tap the button to see them.', pose: 'read', on: /^#\/today/, path: today, at: '.hero a.go[href="#/cards"]', until: at(/^#\/cards$/) },
  { title: 'Pick a subject', text: 'Tap one subject, or Everything to mix them.', pose: 'peek', on: /^#\/cards$/, path: () => 'cards', at: '.scopes', until: at(/^#\/cards\/./) },
  { title: 'Tap the card', text: 'Say what the term means in your head, then turn it over.', pose: 'float', on: /^#\/cards\/./, path: (p) => `cards/subject:${p.subject}`, at: '.deck', until: () => has('.review .rates') },
  { title: 'Did you know it?', text: 'Cards you knew wait longer. The others come back soon.', pose: 'peek', on: /^#\/cards\/./, path: (p) => `cards/subject:${p.subject}`, at: '.deck,.review .rates', until: () => !has('.review .rates') },
  { title: 'Stop any time', text: 'Every card you did is already saved. Tap Stop.', pose: 'float', on: /^#\/cards\/./, path: (p) => `cards/subject:${p.subject}`, at: '.quiz-top .back', until: () => !/^#\/cards\/./.test(location.hash) },
  { title: 'See how you are doing', text: 'Tap Progress.', pose: 'wave', on: /^#\/(cards$|library)/, path: () => 'cards', at: '.app nav a[href="#/progress"]', until: at(/^#\/progress/) },
  { title: 'Your progress', text: 'Scores, study days and finished topics grow here as you study.', pose: 'cheer', on: /^#\/progress/, path: () => 'progress', at: '.tallies', next: 'Next' },
  { title: 'One last place', text: 'Tap Settings.', pose: 'wave', on: /^#\/progress/, path: () => 'progress', at: '.app nav a[href="#/settings"]', until: at(/^#\/settings/) },
  { title: 'Choose your look', text: 'Try both if you like. Backups and this tour are on this page too.', pose: 'peek', on: /^#\/settings/, path: () => 'settings', at: '.themes', next: 'Next' },
  { title: 'Want clearer notes?', text: 'You can download an offline AI here. It is optional, needs Wi-Fi once, and then works without internet.', pose: 'read', on: /^#\/settings/, path: () => 'settings', at: '#ai', next: 'Next' },
]
