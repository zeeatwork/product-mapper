import { chromium, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { buildGraph } from './graph.ts';
import { installClickRecorder } from './inpage.ts';
import { isLocalUrl } from './local.ts';
import type { Session, VisitEvent } from './types.ts';

const { values } = parseArgs({ options: { url: { type: 'string' } } });
const startUrl = values.url;
if (!startUrl || !isLocalUrl(startUrl)) {
  console.error('Usage: npm run record -- --url http://localhost:<port>  (localhost URLs only)');
  process.exit(1);
}

const startedAt = new Date().toISOString();
const sessionsDir = path.resolve('sessions');
mkdirSync(sessionsDir, { recursive: true });
const outFile = path.join(sessionsDir, `${startedAt.replace(/[:.]/g, '-')}.json`);

const session: Session = { startedAt, startUrl, events: [], graph: { nodes: [], edges: [] } };
const save = () => {
  session.graph = buildGraph(session.events);
  writeFileSync(outFile, JSON.stringify(session, null, 2));
};

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: null });

const tabIds = new WeakMap<Page, number>();
let nextTabId = 1;
const tabOf = (page: Page) => tabIds.get(page) ?? 0;

await context.exposeBinding('__pmRecordClick', ({ page }, info: { pageUrl: string; role: string; text: string; locator: string }) => {
  if (!isLocalUrl(info.pageUrl)) return;
  session.events.push({ type: 'click', tabId: tabOf(page), timestamp: new Date().toISOString(), ...info });
  save();
});
await context.addInitScript(installClickRecorder);

let finished = false;
const finish = async () => {
  if (finished) return;
  finished = true;
  save();
  console.log(`\nSaved ${session.events.length} events to ${path.relative(process.cwd(), outFile)}`);
  await browser.close().catch(() => {});
  process.exit(0);
};

const track = (page: Page) => {
  tabIds.set(page, nextTabId++);
  page.on('framenavigated', async (frame) => {
    if (frame !== page.mainFrame() || !isLocalUrl(frame.url())) return;
    // Push immediately so ordering relative to clicks is preserved; fill title once loaded.
    const visit: VisitEvent = { type: 'visit', tabId: tabOf(page), url: frame.url(), title: '', timestamp: new Date().toISOString() };
    session.events.push(visit);
    save();
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    visit.title = await page.title().catch(() => '');
    save();
    console.log(`visit  ${visit.url}  ${visit.title}`);
  });
  page.on('close', () => {
    if (context.pages().length === 0) void finish();
  });
};

context.on('page', track);
browser.on('disconnected', () => void finish());
process.on('SIGINT', () => void finish());

const page = await context.newPage();
console.log(`Recording to ${path.relative(process.cwd(), outFile)}. Close the browser window or press Ctrl+C to stop.`);
try {
  await page.goto(startUrl);
} catch (err) {
  console.error(`Could not open ${startUrl}: ${(err as Error).message.split('\n')[0]}. Is the app running?`);
  finished = true;
  await browser.close();
  process.exit(1);
}
