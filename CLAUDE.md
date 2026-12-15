# product-mapper

Records an exploratory browser session against a local web app (Ghost, mock data) and builds a map of screens and steps. Rule-based engines only — no AI/ML in the product.

## Stack
- TypeScript run directly by Node 22.18+ (no build step; `erasableSyntaxOnly`, so no enums or namespaces)
- Playwright for recording, replay and tests
- Imports use `.ts` extensions (`import { x } from './types.ts'`)

## Commands
- `npm test` — Playwright tests in `tests/`
- `npm run typecheck` — must pass before any commit
- `npm run record -- --url http://localhost:2368`
- `npm run view`

## Layout
- `src/record.ts` recorder entry · `src/inpage.ts` in-page click capture
- `src/graph.ts` builds the graph · `src/types.ts` shared types
- `src/view.ts` viewer · `src/local.ts` localhost check
- `tests/` one spec per module

## Rules
- Never read or edit `sessions/` (recorded data, can be large). Summarise snapshots with a script instead of reading them.
- Keep the privacy rules: never read input values; mask email/password; localhost URLs only; no outside network calls.
- No credentials, keys or real personal data in code, tests or fixtures. Made-up data only.
- Change only files in this repo. Keep diffs small.
- Every change adds or updates a test. Run `npm test` and `npm run typecheck` before saying a task is done.
- Fingerprints and outputs must be deterministic: no timestamps, random values or object-order dependence in identity logic.
- Before coding, state your plan in 3–5 bullets and wait for approval.
