import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { buildGraph } from './graph.ts';
import type { Graph, Session } from './types.ts';

const { values } = parseArgs({ options: { port: { type: 'string', default: '4173' } } });
const port = Number(values.port);
const sessionsDir = path.resolve('sessions');

function latestSession(): { file: string; session: Session } | null {
  let files: string[];
  try {
    files = readdirSync(sessionsDir).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return null;
  }
  const file = files.at(-1);
  if (!file) return null;
  return { file, session: JSON.parse(readFileSync(path.join(sessionsDir, file), 'utf8')) };
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function render(file: string, session: Session, graph: Graph): string {
  const titleOf = new Map(graph.nodes.map((n) => [n.url, n.title]));
  const label = (url: string) => esc(titleOf.get(url) || url);
  const pages = graph.nodes
    .map((n) => `<tr><td>${esc(n.title)}</td><td><code>${esc(n.url)}</code></td><td>${n.visits}</td></tr>`)
    .join('');
  const edges = graph.edges
    .map(
      (e) =>
        `<tr><td title="${esc(e.from)}">${label(e.from)}</td><td title="${esc(e.to)}">${label(e.to)}</td><td>${e.count}</td>` +
        `<td>${e.clicks.map((c) => `<code>${esc(c.locator)}</code>`).join('<br>')}</td></tr>`,
    )
    .join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Product Map</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 2rem; color: #222; background: #fff; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 2rem; }
  th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f4f4f4; }
  code { font-size: 12px; word-break: break-all; }
</style></head><body>
<h1>Product Map</h1>
<p>Session <code>${esc(file)}</code>, started ${esc(session.startedAt)} at <code>${esc(session.startUrl)}</code></p>
<h2>Pages (${graph.nodes.length})</h2>
<table><tr><th>Title</th><th>URL</th><th>Visits</th></tr>${pages}</table>
<h2>Transitions (${graph.edges.length})</h2>
<table><tr><th>From</th><th>To</th><th>Count</th><th>Clicked</th></tr>${edges}</table>
</body></html>`;
}

createServer((req, res) => {
  if (req.url !== '/') {
    res.writeHead(404).end();
    return;
  }
  const latest = latestSession();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!latest) {
    res.end('<!doctype html><title>Product Map</title><p>No sessions yet. Run <code>npm run record -- --url http://localhost:PORT</code>.</p>');
    return;
  }
  res.end(render(latest.file, latest.session, buildGraph(latest.session.events)));
}).listen(port, '127.0.0.1', () => {
  console.log(`Viewing latest session at http://localhost:${port}`);
});
