# Claynotes

A study app that turns your files into notes, quizzes and flashcards. Everything runs on your own device, with no account, server or API key.

**[Open the app](https://zneb21.github.io/claynotes/)** and press **Try a sample**.

![Today screen in the Otter pond theme](docs/images/otter-today.webp)

## What it does

- **Reads your files:** PDF, Word, PowerPoint, text, photos, scanned pages, audio and video.
- **Writes notes as questions**, so you recall the answer before you see it. Every note links to its page or moment in the recording.
- **Makes quizzes** with a percentage, topics to improve, and an explanation for every answer.
- **Schedules flashcards** with FSRS. Add, edit or delete your own.
- **Sorts by subject:** make subjects yourself, upload straight into one, or let the app choose.
- **Plans for exams:** topics are spread over the days before the date, and you can add the plan to your calendar.
- **Keeps your mistakes** until you get them right on three different days.
- **Also:** search, read aloud, a focus timer and backups.

How each study feature relates to research, including where the evidence is weak, is in [docs/study-design.md](docs/study-design.md).

## Three themes

| Paper and clay | Handmade | Otter pond |
|---|---|---|
| ![Paper and clay](docs/images/clay-today.webp) | ![Handmade](docs/images/handmade-today.webp) | ![A quiz answer in Otter pond](docs/images/otter-quiz.webp) |

They share one layout, so switching changes the look and nothing else.

Notes sit beside the original page:

![Notes beside the original page](docs/images/clay-notes.webp)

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

## License

[MIT](LICENSE)
