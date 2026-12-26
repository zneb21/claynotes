# Claynotes

Offline study app: files in, notes, quizzes and flashcards out. Full plan: `docs/plan.md`.

## Rules that are easy to break

- Works offline after first setup. No API keys, servers, analytics or runtime CDN requests. The only network use is the user-started model download.
- iPad Air M2 is the main target. The A16 iPad is a tester and never limits the M2 version.
- Every feature must work with no AI model, through the rules engine.
- Design must be top tier, never bland or generic. Every UI change meets the "Design quality bar" in `docs/plan.md`, including empty, loading, error and offline states.
- Two switchable themes: Otter pond (the default) and Handmade (`src/ui/`, artwork in `design/clay/`). The same 3D otter is in both. Each has a light and a dark version (`data-mode`, colours in `src/ui/dark.css`). Every screen and state must be designed in all four, and switching never changes data.
- A category chosen by the user is never changed by auto-detect.
- Browser data is tied to the origin and to the `/claynotes/` path. Do not rename the repo or change database names without a migration.
- Never commit study files, transcripts or backups. Test fixtures use original content only.

## Commands

`pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e` (set `CHANNEL=msedge` on Windows to use installed Edge)

TypeScript stays below 6.1 until typescript-eslint supports newer versions.

## Git workflow

- Never commit to `main`. Create a task branch first (`feat/...`, `fix/...`, `chore/...`).
- Never make one catch-all commit. Check `git status` and `git diff`, then group changes into small logical commits.
- Conventional Commits with concise, natural descriptions.
- No Co-Authored-By trailers, emojis, AI attributions or mentions of Claude in commits or PRs.
- Before merging, run lint, typecheck, test, build and test:e2e. Fix failures on the task branch.
- Then switch to `main`, pull, merge the branch, delete it locally, and push `main`.
