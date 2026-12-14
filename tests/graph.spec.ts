import { expect, test } from '@playwright/test';
import { buildGraph } from '../src/graph.ts';
import type { ClickEvent, SessionEvent, VisitEvent } from '../src/types.ts';

const visit = (url: string, title = '', tabId = 1): VisitEvent => ({ type: 'visit', tabId, url, title, timestamp: '' });
const click = (pageUrl: string, locator: string, tabId = 1): ClickEvent => ({
  type: 'click', tabId, pageUrl, role: 'link', text: locator, locator, timestamp: '',
});

const A = 'http://localhost:2368/';
const B = 'http://localhost:2368/about/';
const C = 'http://localhost:2368/blog/';

test('pages become nodes with visit counts and latest title', () => {
  const g = buildGraph([visit(A, 'Home'), visit(B, 'About'), visit(A, 'Home v2')]);
  expect(g.nodes).toEqual([
    { url: A, title: 'Home v2', visits: 2 },
    { url: B, title: 'About', visits: 1 },
  ]);
});

test('a click followed by a new page creates an edge', () => {
  const g = buildGraph([visit(A), click(A, 'about-link'), visit(B)]);
  expect(g.edges).toEqual([
    { from: A, to: B, count: 1, clicks: [{ role: 'link', text: 'about-link', locator: 'about-link' }] },
  ]);
});

test('navigation without a click creates no edge', () => {
  const g = buildGraph([visit(A), visit(B)]);
  expect(g.nodes).toHaveLength(2);
  expect(g.edges).toEqual([]);
});

test('a click that does not change the page creates no edge', () => {
  const g = buildGraph([visit(A), click(A, 'toggle'), visit(A)]);
  expect(g.edges).toEqual([]);
});

test('a click is only consumed by the next visit', () => {
  // click -> B, then a redirect/back to C without a new click
  const g = buildGraph([visit(A), click(A, 'x'), visit(B), visit(C)]);
  expect(g.edges.map((e) => [e.from, e.to])).toEqual([[A, B]]);
});

test('repeated transitions are merged and distinct locators kept', () => {
  const events: SessionEvent[] = [
    visit(A), click(A, 'nav'), visit(B),
    click(B, 'home'), visit(A),
    click(A, 'nav'), visit(B),
    click(B, 'home'), visit(A),
    click(A, 'footer'), visit(B),
  ];
  const g = buildGraph(events);
  expect(g.edges).toHaveLength(2);
  const ab = g.edges.find((e) => e.from === A && e.to === B);
  expect(ab?.count).toBe(3);
  expect(ab?.clicks.map((c) => c.locator)).toEqual(['nav', 'footer']);
  const ba = g.edges.find((e) => e.from === B && e.to === A);
  expect(ba?.count).toBe(2);
});

test('tabs are tracked independently', () => {
  const g = buildGraph([visit(A, '', 1), visit(A, '', 2), click(A, 'x', 1), visit(C, '', 2), visit(B, '', 1)]);
  expect(g.edges.map((e) => [e.from, e.to])).toEqual([[A, B]]);
});
