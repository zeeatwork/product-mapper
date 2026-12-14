import type { ClickEvent, Graph, GraphEdge, GraphNode, SessionEvent } from './types.ts';

/**
 * Pages are nodes. An edge is added when a click in a tab is followed by a
 * visit to a different URL in that same tab. Visits with no preceding click
 * (typed URL, back button, redirects) add nodes but no edges.
 */
export function buildGraph(events: SessionEvent[]): Graph {
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();
  const currentUrl = new Map<number, string>();
  const pendingClick = new Map<number, ClickEvent>();

  for (const ev of events) {
    if (ev.type === 'click') {
      pendingClick.set(ev.tabId, ev);
      continue;
    }

    const node = nodes.get(ev.url) ?? { url: ev.url, title: '', visits: 0 };
    node.visits += 1;
    if (ev.title) node.title = ev.title;
    nodes.set(ev.url, node);

    const from = currentUrl.get(ev.tabId);
    const click = pendingClick.get(ev.tabId);
    if (click && from !== undefined && from !== ev.url) {
      const key = `${from}\u0000${ev.url}`;
      const edge = edges.get(key) ?? { from, to: ev.url, count: 0, clicks: [] };
      edge.count += 1;
      if (!edge.clicks.some((c) => c.locator === click.locator)) {
        edge.clicks.push({ role: click.role, text: click.text, locator: click.locator });
      }
      edges.set(key, edge);
    }

    pendingClick.delete(ev.tabId);
    currentUrl.set(ev.tabId, ev.url);
  }

  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}
