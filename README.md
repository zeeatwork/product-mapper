# product-mapper

Record an exploratory browser session against a local web app and save it as a JSON map of pages and click transitions.

Requires Node 22.18+ (runs TypeScript directly, no build step).

## Setup

```sh
npm install
npx playwright install chromium
```

## Usage

```sh
npm run record -- --url http://localhost:2368
```

A Chromium window opens. Click around, then close the window or press Ctrl+C. The session is written to `sessions/<timestamp>.json` as you go and contains:

- `events`: page visits (`url`, `title`, `timestamp`) and clicks (`pageUrl`, `role`, `text`, `locator`, `timestamp`)
- `graph`: `nodes` (pages) and `edges` (clicks followed by a navigation to a different page in the same tab)

```sh
npm run view            # http://localhost:4173
npm run view -- --port 5000
```

Serves a plain HTML page that lists the pages and transitions from the most recent session.

## Privacy

- Input, textarea and select values are never read. Text typed into `contenteditable` editors is never read either.
- Clicks on password and email fields are recorded as `[masked]`.
- Only `localhost`, `127.0.0.1`, `[::1]` and `*.localhost` URLs are accepted. Pages on other hosts are not logged.
- The viewer binds to `127.0.0.1` only. The tool makes no outside network calls.

## Tests

```sh
npm test          # graph logic + in-page recorder privacy checks
npm run typecheck
```
