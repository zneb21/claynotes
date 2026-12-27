# Claynotes

A study app that turns your files into notes, quizzes and flashcards. Everything runs on your own device, with no account, server or API key.

**[Open the app](https://zneb21.github.io/claynotes/)** and press **Try a sample**, or press **Show me around** and the otter walks you through the real app, waiting for each tap.

![Today screen in the Otter pond theme](docs/images/otter-today.webp)

The guided tour, from notes to a quiz to flashcards:

![Moving pictures of the guided tour](docs/images/tour.webp)

## What it does

- **Reads your files:** PDF, Word, PowerPoint, text, photos, scanned pages, audio and video.
- **Writes notes as questions**, so you recall the answer before you see it. Every note links to its page or moment in the recording.
- **Makes quizzes** with a percentage, topics to improve, and an explanation for every answer.
- **Schedules flashcards** with FSRS. Pick a subject, tap a card to flip it from term to definition or the other way round, and add, edit or delete your own.
- **Sorts by subject:** make subjects yourself, upload straight into one, or let the app choose. It makes a new subject when none fits, and any file can be moved later.
- **Subjects that look like yours:** any colour, 117 clay icons, or your own picture.
- **Prints reviewers:** pick subjects or files and get a two-column PDF of headings, terms and points, in clay with the otter or in a simple layout that saves ink. Made on the device, on A4, Letter, long bond or B5.
- **Plans for exams:** topics are spread over the days before the date, and you can add the plan to your calendar.
- **Picture cards:** cover the labels on a diagram, map or page of your file, and each one becomes a flashcard.
- **More ways to practise:** a matching game, a topic map for each subject, and scratch paper for a Pencil, finger or mouse.
- **Works with Anki:** save a subject's text cards as a file Anki can import.
- **Cheers you on** with short messages, a streak for right answers in a row, and the days you studied.
- **Keeps your mistakes** until you get them right on three different days.
- **Also:** search, read aloud, a focus timer and backups.

How each study feature relates to research, including where the evidence is weak, is in [docs/study-design.md](docs/study-design.md).

## Two themes

| Otter pond | Handmade |
|---|---|
| ![A quiz answer in Otter pond](docs/images/otter-quiz.webp) | ![Today in Handmade](docs/images/handmade-today.webp) |

They share one layout, so switching changes the look and nothing else. The same otter, modelled in 3D, is in both.

Each has a dark version. Light is the default. Choose dark, or let it follow your device:

| Otter pond at night | Handmade at night |
|---|---|
| ![Quiz setup in the dark Otter pond](docs/images/otter-dark.webp) | ![Progress in the dark Handmade](docs/images/handmade-dark.webp) |

The guide lets you practise each step before using your own files:

![A flashcard step in the guide](docs/images/handmade-guide.webp)

Progress shows your last scores and what to work on:

![Progress screen](docs/images/otter-progress.webp)

Notes sit beside the original page:

![Notes beside the original page](docs/images/otter-notes.webp)

## Install on an iPad

1. Open the link in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open Claynotes from the Home Screen and wait for **Ready offline**.

There is nothing to renew. Your data stays on that device, and deleting the app deletes the data, so save a backup in Settings now and then.

## Three ways to write notes

| Way | Needs | Good for |
|---|---|---|
| Built-in rules | Nothing | Instant notes and questions on any device |
| Offline AI | One download of 0.7 to 2.4 GB, and a device with WebGPU | Better questions, still private |
| Chatbot paste-in | Any chatbot you already use | Hard material. The app gives you the prompt and checks the reply |

Generated questions must quote a sentence that is really in your file, have one answer, and be answered correctly by the model without seeing the key. This removes many bad questions, not all of them, so each one can be edited or reported.

## How it is built

React, TypeScript and Vite, installed as a web app. Records are in IndexedDB through Dexie.

| Job | Library |
|---|---|
| PDF, Word, PowerPoint | pdf.js, mammoth, JSZip |
| Scans and photos | tesseract.js, English and Filipino |
| Recordings | Mediabunny and Whisper through transformers.js |
| Offline AI | WebLLM with Qwen or Llama |
| Flashcard schedule | ts-fsrs |

The clay artwork is modelled and rendered by scripts in [design/clay](design/clay).

```
src/core/      reading, writing, grading and planning, with no interface code
src/data/      database and backups
src/ai/        offline models, in background workers
src/features/  one folder for each screen
src/ui/        themes and shared parts
```

## Run it yourself

```sh
pnpm install
pnpm dev
```

Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`

The browser tests run in Chromium and in WebKit, the engine behind Safari, on every push.

## Speed

Measured in Edge on a laptop with 1,000 extra cards and 2,000 answers (`node e2e/speed.mjs`). The last two columns slow the processor down 4 times. These are not iPad results.

| Action | Target | Laptop | 4x slower, before | 4x slower, after |
|---|---|---|---|---|
| Open the app offline | 1.5 s | 0.30 s | 0.86 s | 0.74 s |
| 30-page PDF to notes | 6 s | 0.33 s | 1.05 s | 1.08 s |
| Show Today | 0.1 s | 0.013 s | 0.125 s | 0.097 s |
| Show Progress | 0.1 s | 0.030 s | 0.147 s | 0.108 s |
| Flip a card | 0.1 s | 0.017 s | 0.066 s | 0.066 s |
| Search 1,000 cards | 0.2 s | 0.007 s | 0.026 s | 0.026 s |

Very long files, before and after:

| Measured | Before | After |
|---|---|---|
| Writing the notes of 400 pages, laptop | 8.0 s | 0.4 s |
| Longest freeze while printing four 120-page books, 4x slower | 1.95 s | 0.07 s |
| Reading those four books, 4x slower | 8.3 s | 5.4 s |
| Show Quiz with those four books, 4x slower | 0.85 s | 0.31 s |
| Show Topic map with those four books, 4x slower | 0.85 s | 0.19 s |

The first visit saves the whole app for offline use. Saving eight files at a time instead of one took this from 64 seconds to between 6 and 28 seconds on the live site, over three tries.

## License

[MIT](LICENSE). The clay icons are modelled from [Phosphor Icons](https://phosphoricons.com), also MIT.
