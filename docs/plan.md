# Reviewer app: full development plan

Working name: **Claynotes** (easy to change, but only before Phase 1, see "Fixed URL" under Risks).

## Context

You want a personal study app, inspired by Thea, that turns PDFs, Word files, PowerPoints and videos into notes, quizzes and flashcards, sorted into categories by you or automatically. It is built first for an iPad Air M2, also used on a laptop, with an iPad A16 as a test device, and public on GitHub as a portfolio piece.

Your answers set these rules:

| Decision | What it means |
|---|---|
| Works offline throughout | No API, server, login or key. After first setup, everything works in airplane mode |
| No upkeep | A Home Screen web app: free, no 7-day expiry, no Apple account |
| Data stays on each device | Each iPad and the laptop has its own library, linked by a file you export and import |
| Offline AI + optional paste-in | A free model runs on the device. A chatbot can help with hard material but is never required |
| iPad Air M2 first | Design, AI model, speed and features are tuned for the M2 (8 GB memory). The A16 (6 GB) is only a tester: core studying should work there, but it never limits the M2 version |
| xtool | Set up on this PC as an optional native track. The main app never depends on it |

**What to expect:** small offline models write simpler and sometimes wrong questions. The plan handles this with automatic checks, a source link on every item, easy editing, and generation on the laptop for the best quality.

## Features

### Your features, improved

| Feature | First version | Improvement |
|---|---|---|
| **Upload** | PDF, DOCX, PPTX, MP4/MOV, plus audio, images, pasted text | Resumable queue, duplicate detection, OCR for scanned pages. Old `.doc`/`.ppt` files get a "re-save as .docx/.pptx" message |
| **Summary notes** | Short overview, key points, terms, sections | Three lengths, editable, each point links to its page, slide or timestamp |
| **Quiz** | Multiple choice, true/false, fill-in-the-blank, identification | Choose count, topics and difficulty. Practice mode (instant feedback) or exam mode (timed) |
| **Results** | Percentage, correct out of total, review of every answer | Score per topic, areas to improve linked to the exact notes, "Drill my weak areas" button, trend over time |
| **Flashcards** | Generate, add, edit, delete, undo delete | Spaced repetition using FSRS, a modern scheduler that generally needs fewer reviews than the older SM-2 |
| **Categories** | Three ways to sort, see below | Your own choice always wins over auto-detect |

#### How categories work

1. **Make your own:** create, rename, recolor, reorder, merge or delete categories at any time, even while empty.
2. **Upload straight into one:** open a category and add files there. They stay there, and auto-detect is skipped.
3. **Sort by hand:** drag a file onto a category, use "Move to…", or select several files and move them together.
4. **Auto-detect:** files uploaded from the plus button go to the subject that fits, or a new subject is made when you do not have it yet. You can undo it, or move the file at any time. Unclear files go to "Unsorted" instead of guessing.
5. **Make it yours:** any colour, one of 117 clay icons, or your own picture.

- Each file has one category. Its notes, quizzes and flashcards move with it.
- Auto-detect never moves a file you placed yourself, and it learns from your corrections. It can be switched off in Settings.
- Deleting a category asks whether to move its files to "Unsorted" (the default) or delete them too.

### Suggested additions

| Priority | Feature | Why |
|---|---|---|
| **Must** | Backup, restore and study packs | There is no cloud copy, so this protects your data and moves work between devices |
| **Must** | "Today" screen | One button for due cards and weak topics |
| **Must** | Mistake notebook | Missed questions return until answered correctly on separate days |
| **Must** | Paste-in import | Copies a prompt for any chatbot, then checks and imports the reply |
| **Should** | Search everything | Notes, cards and original text |
| **Should** | Exam dates | Spreads topics up to the exam, with calendar file export for reminders |
| **Should** | Confidence rating | Highlights answers you were sure about but got wrong |
| **Should** | Read aloud and focus timer | Uses the device's offline voices |
| **Later** | Matching game, image occlusion, Pencil scratchpad, Anki export, topic map, dark mode | Useful, but not needed to prove the app. All but dark mode are built |

**Left out:** accounts, live sync, social features, leaderboards, and YouTube links (they need internet).

## Technical design

**Stack:** React, TypeScript and Vite as an installable web app, hosted free on GitHub Pages. pnpm, Vitest, Playwright and ESLint.

| Need | Choice |
|---|---|
| Offline app shell | `vite-plugin-pwa`, all fonts and assets bundled, updates only when you tap "Update" |
| Records | IndexedDB through Dexie, with versioned migrations |
| Original files | Browser private file storage (OPFS). Videos keep the transcript, and the original is optional |
| PDF / Word / PowerPoint | `pdfjs-dist` / `mammoth` / JSZip plus an XML parser (slides and speaker notes) |
| Scanned pages | `tesseract.js`, English and Filipino |
| Video and audio | Mediabunny to stream audio out, then Whisper through `transformers.js`, in saved chunks |
| Offline AI | WebLLM (WebGPU) in a background worker |
| Categorizing | Small embedding model, with keyword matching as fallback |
| Scheduling / validation | `ts-fsrs` / `zod` |

### Generation pipeline

`File → extracted text with source positions → ~800-token chunks → topics → notes, questions, cards → checks → saved draft`

Everything goes through one `Generator` interface with three interchangeable engines:

1. **Rules engine:** always available, no download. Picks key sentences, terms and fill-in-the-blanks.
2. **Local model:** works chunk by chunk, because small models handle little text at once.
3. **Paste-in:** the same format, validated the same way.

**Checks on every generated item:** valid format, exactly one correct answer, no duplicate choices, and a supporting quote that really appears in the source. A failed item is retried once, then replaced by the rules engine. These checks catch invented quotes, not every wrong answer, so items also get Edit and Report buttons.

### Models per device (confirmed by testing in Phase 0)

| Device | Starting candidate | Memory listed by WebLLM |
|---|---|---|
| Laptop (RTX 4050, 6 GB) | Qwen3.5 4B | 3.9 GB |
| **iPad Air M2 (main)** | Qwen3.5 2B, the largest that looks realistic in Safari, else a 1B model | 2.2 GB |
| iPad A16 (tester) | Gemma 3 1B or Llama 3.2 1B, else rules engine only | 0.7–0.9 GB |

**If Safari limits the M2 too much:** the native xtool version moves up in priority, because it can use Apple's built-in offline AI, which supports the M2 with no model download. It needs a working install route (see xtool below). Until then, the laptop makes the heavy study packs.

Safari can silently close a page that uses too much memory. The app records "model loading" beforehand, so if it restarts mid-load it switches to a smaller model or the rules engine instead of crash-looping.

### Data model

`Category → Document → Chunk → Topic`, with `Note`, `Card`, `ReviewLog`, `Question`, `QuizAttempt`, `Answer` and `Exam` attached. Each document records whether its category was set by you or by auto-detect. Every record has a unique ID, timestamps and a deleted marker, so importing a pack merges instead of overwriting. Review history is only ever added to.

### Scoring

- Percentage = correct ÷ total. Skipped counts as incorrect and is shown separately.
- Fixed code grades the answers, never the AI. Identification accepts listed synonyms and small typos, and you can override a grade.
- Topic mastery weights recent answers more. "Area to improve" means under 75% with at least 3 answers. Fewer shows "not enough data".

### Structure

```
src/app/         routes, layout, PWA setup
src/ui/          clay design system
src/features/    library, notes, quiz, flashcards, today, settings
src/core/        ingest, generate, grade, schedule, categorize (no UI)
src/data/        database, file storage, backup and study packs
src/workers/     AI, transcription, OCR
native/          optional xtool Swift app
docs/            architecture, decisions, screenshots
```

## Design system

Soft clay, taking its feel from your reference: chunky rounded cards, an inner highlight with a soft lower shadow, dotted paper background, uneven card heights, small illustrations. It gets its own layout and mascot so it doesn't look like a LAB-ot copy.

| Token | Value | Use |
|---|---|---|
| Sky | `#9ED3DC` | Main surfaces, navigation, upload |
| Cream | `#F7FFE0` | Page background, notes |
| Pink | `#FCB7C7` | Flashcards, highlights |
| Rose | `#CA6180` | Accents, large text, icons |
| Deep rose (added) | `#9C3D5C` | Buttons with white text, links |
| Ink (added) | `#2E2A3B` | Body text |

White on your rose is about 3.8:1, below the 4.5:1 needed for normal text, which is why deep rose is added.

- **Components:** button, card, input, tabs, flashcard, quiz option, progress ring, dialog, toast, empty state. Pressing squashes the clay, and reduced-motion is respected.
- **iPad:** 44 px touch targets, safe areas, portrait, landscape and Split View, keyboard shortcuts.
- **Accessibility:** right and wrong use an icon and text, never color alone.
- **Screens:** Today, Library, Category, Document (source beside notes), Quiz setup, Quiz, Results, Flashcards, Progress, Settings (models, storage, backup).

### Design quality bar

The design must be top tier: distinctive, polished and never bland or generic. The Phase 0 device test page is a throwaway tool and is not the app's design.

- **Direction first:** Phase 1 starts with three clearly different visual directions for the Today, Document and Quiz screens. One is chosen before any app screen is built.
- **Own identity:** a drawn mascot with several moods, custom illustrations and icons, and a chosen typeface pair bundled for offline use. No stock icon grids, default fonts or repeated identical card rows.
- **Layout with a point of view:** each screen has one clear focus and a composition that suits its job, designed for iPad landscape and portrait instead of a stretched phone or web page.
- **Every state is designed:** empty, loading, generating, partial, error, offline, success, first use, very long text and hundreds of items.
- **Touch and motion:** clay presses, card flips and swipes, answer feedback and a results reveal, all interruptible and fast, with a reduced-motion version.
- **Words count:** button labels, errors and empty screens are short, warm and specific.
- **Reviewed every phase:** real screenshots at iPad size are critiqued for hierarchy, spacing, type, color, contrast and consistency, then fixed before the phase closes.

### Themes

The app has two themes, switched from Settings and remembered on the device:

- **Otter pond (default):** smooth river-stone clay modelled in Blender (`design/clay/otter.py`), Grandstander headings, water behind the page.
- **Handmade:** brighter, hand-shaped clay drawn in the browser, Bagel Fat One headings, with the same modelled otters.

The otter is the only character, in every theme, and each theme shows it in its own scene. Icons inside the app are one white clay set (`src/ui/bits`) tinted with a single colour a theme. Only rewards are gold.

Both use the same content, components and layout, and only the look changes. Rendered clay ships as small WebP images inside the app, so it works offline and costs the iPad very little to draw. Preview: `design/directions/index.html`.

## Phases

Each phase ends with a check that must pass before the next.

| # | Work | Done when |
|---|---|---|
| **0. Prove the risky parts** | Throwaway test page: load models on the laptop and both iPads, generate 20 questions from a real file, transcribe 10 minutes of video, reopen in airplane mode | We have measured results and fixed the model per device. The M2 result decides the design. A failure on the A16 alone doesn't block anything |
| **1. Foundation** | Choose a visual direction, then repo, `CLAUDE.md`, CI, clay components, navigation, database, install and offline support | The chosen direction meets the design quality bar on the M2, and the app installs and opens in airplane mode, with a quick check on the A16 |
| **2. Library** | Upload PDF, DOCX, PPTX and text; create and manage categories, upload into them, move files by hand; basic keyword auto-detect; **backup and restore** | All sorting methods work, and a backup restores perfectly on another device |
| **3. Core study loop** | Rules engine, notes, quiz, scoring, results, flashcards with FSRS, Today | A full study session works with no AI model |
| **4. Offline AI** | Model manager, local generation, checks, paste-in, smarter auto-detect | At least 80% of 50 sampled questions are judged usable, on the laptop and on the M2 |
| **5. Video and scans** | Transcription, OCR, timestamps | A 1-hour lecture finishes on the laptop, and resumes if interrupted |
| **6. Smarter review** | Mistake notebook, weak-area drills, exam dates, search, confidence, read aloud, timer | Used for one real week of study on the M2 |
| **7. Portfolio release** | README with screenshots and demo clip, sample subject, MIT license, accessibility pass | A stranger can try it from the link without help |
| **8. Optimization (last step)** | Measure, fix the slowest things first, measure again, then tag v1.0. See "Speed" below | Speed targets are met on the M2, with before and after numbers in the README |
| **X. xtool track** | Setup below, then an optional native wrapper that can use Apple's built-in AI on the M2 | Test app builds on this PC |

Phase X can happen any time and never blocks the others.

## Speed

Phase 0 records the first timings and each phase keeps them from getting worse, so Phase 8 improves on real numbers.

| Action on the iPad Air M2 | Target |
|---|---|
| Open the installed app, offline | Under 1.5 seconds |
| Change screen, flip a card, answer a question | Under 0.1 seconds |
| Search 1,000 cards | Under 0.2 seconds |
| Scroll and animate | Smooth 60 fps |
| First notes from a 30-page text PDF (rules engine) | Under 6 seconds |
| AI generation | Target set from Phase 0 results |

The A16 is timed for information only. It has no targets to meet.

**Where big gains are most likely, in order:**

1. **Never do the same work twice:** save extracted text, chunks and AI results, and only redo parts that changed.
2. **Show results as they arrive:** rules-engine notes appear first, then AI results replace them section by section. You can study while the rest finishes.
3. **Less AI work:** skip repeated or empty slides, use shorter prompts and outputs, keep the model loaded between chunks, and use the smallest model that passes the quality check.
4. **Use the graphics chip** for AI and transcription, with a slower fallback only when needed.
5. **Keep the screen free:** parsing, AI and search run in background workers.
6. **Load less:** open only the code a screen needs, draw only visible list items, and batch database writes.
7. **Cheaper clay:** animate only movement and opacity, never the shadows, which are slow to redraw.

**About "10x faster":** without knowing what your friend changed, I can't confirm it or promise the same here. Repeat work can improve by that much or more through saved results, but first-time AI generation is limited by the M2 chip. If you can get their method (a tool name, link or screenshot), it gets tested in Phase 8 and kept only if the timings improve and quality holds.

## xtool setup on this PC

**Found:** Windows 11, virtualization enabled in firmware, 16 GB RAM, Node, pnpm, git and GitHub CLI ready. WSL is **not installed**, and C: has only **38 GB free** (there is no other drive).

1. **You:** free up space. I suggest 60 GB or more free, since Linux, Swift and the unpacked Xcode are large.
2. Install WSL with Ubuntu 24.04. **You** approve the admin prompt and restart.
3. In Ubuntu: Swift 6.4, `usbmuxd`, `libimobiledevice-utils`. On Windows: `usbipd-win`, for USB access to the iPad.
4. Install the stable xtool 1.26.0, not the 2.0 beta.
5. **You:** sign in to Apple's site and download Xcode 27.1 (`Xcode.xip`).
6. Install the iOS SDK from that file, then build a Hello app with `xtool dev build --ipa`.
7. **You**, later and optional: run `xtool setup` and type your own Apple login.

**Known problems (checked 26 December 2026):**
- Free Apple ID login is failing for many WSL users ([#538](https://github.com/xtool-org/xtool/issues/538), [#560](https://github.com/xtool-org/xtool/issues/560)). Building should still work, but installing on the iPad may have to wait for a fix or a paid account. I won't use the unofficial login proxies suggested there.
- Xcode extraction can hang at 72% on WSL ([#316](https://github.com/xtool-org/xtool/issues/316)).

## Git workflow (written into `CLAUDE.md`)

- Never commit to `main`; use `feat/…`, `fix/…` or `chore/…` branches. The one exception is an empty first commit, because `main` has to exist before anything can branch from it.
- Check `git status` and `git diff`, then make small logical commits in Conventional Commits style.
- No Co-Authored-By lines, emojis, AI attributions or mentions of Claude in commits or PRs.
- Before merging: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. Fix failures on the branch.
- Then: switch to `main`, pull, merge, delete the local branch, push.
- Commits use your GitHub no-reply address, so your email isn't published.

Example for Phase 1: `chore/project-setup`, `feat/clay-design-system`, `feat/local-database`, `feat/offline-install`.

## Risks

| Risk | Protection |
|---|---|
| The M2 can't run a good model in Safari | Phase 0 tests this first. The native version is the next option, and the rules engine and laptop-made packs always work |
| iPadOS clears app data | Request persistent storage, show backup age, remind weekly, and automatically back up before database upgrades |
| Deleting the Home Screen app erases its data | Warning in Settings and onboarding, plus backups |
| **Fixed URL** | Data is tied to the web address, so the repo name is final once you start real use |
| An update breaks something | Updates are opt-in, versions are pinned, and old databases are tested against new code |
| Model download source disappears | Downloaded models keep working, and the rules engine needs none |
| Copyrighted lecture files leak | Your files never enter the repo. The demo uses content written for it |

## Verification

- **Unit tests:** grading, percentages, mastery, scheduling, generation checks, file parsing with sample files, category rules (auto-detect never overrides you), pack merging, database upgrades.
- **Browser tests:** upload → notes → quiz → results → flashcards, in Chromium and WebKit at iPad Air size, portrait and landscape, with the network off.
- **Speed tests:** the same sample files timed on the laptop and both iPads, compared with the previous phase.
- **AI quality set:** 5 varied documents, scored again whenever a model or prompt changes.
- **Real iPad Air M2 checklist, every phase** (the A16 gets a quick open-and-study check)**:** airplane mode, force close and reopen, rotate, Split View, keyboard, restore a backup. WebKit tests on Windows are not a substitute for real Safari.

## First steps after approval

1. Create the project folder with `CLAUDE.md` and this plan in `docs/`.
2. Create the **public** repo `zneb21/claynotes` and turn on GitHub Pages, which also gives the iPads a link to test.
3. Build the Phase 0 test page on `chore/device-spike`. You open it on the M2 first, then the A16, and send me the results.
4. Start the xtool setup once you've freed space and are ready to restart.
