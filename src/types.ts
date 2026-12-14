export interface VisitEvent {
  type: 'visit';
  tabId: number;
  url: string;
  title: string;
  timestamp: string;
}

export interface ClickEvent {
  type: 'click';
  tabId: number;
  pageUrl: string;
  role: string;
  text: string;
  locator: string;
  timestamp: string;
}

export type SessionEvent = VisitEvent | ClickEvent;

export interface GraphNode {
  url: string;
  title: string;
  visits: number;
}

export interface EdgeClick {
  role: string;
  text: string;
  locator: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  count: number;
  clicks: EdgeClick[];
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Session {
  startedAt: string;
  startUrl: string;
  events: SessionEvent[];
  graph: Graph;
}
