import { TOPICS, type TopicDef } from "./topics";
import { layout3d, type Vec3 } from "./layout";

export type NodeKind = "topic" | "post" | "project" | "showcase" | "note" | "card";

export interface SourceDoc {
  kind: Exclude<NodeKind, "topic">;
  slug: string;
  title: string;
  summary: string;
  href: string;
  terms: readonly string[];
  /** YYYY.MM.DD */
  date?: string;
}

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  blurb: string;
  href?: string;
  date?: string;
  pos: Vec3;
}

export interface GraphData {
  nodes: GraphNode[];
  /** nodes 배열의 위치 두 개. 앞쪽 < 뒤쪽 */
  links: [number, number][];
}

/** 카드 하나가 여러 주제에 걸리면 선이 엉킨다. 사전 순서상 앞선 두 개만 잇는다 */
const MAX_TOPICS_PER_CARD = 2;
/** 글·프로젝트가 하나도 없는 주제는 카드가 이만큼 모여야 노드가 된다 */
const MIN_CARDS_FOR_TOPIC = 3;

/** "Next.js 14", "Tailwind CSS v4", "Veo 3.1" → 버전을 뗀 소문자 표기 */
export function normalizeTerm(term: string): string {
  return term.trim().toLowerCase().replace(/\s+v?\d+(\.\d+)*$/, "");
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const TOPIC_PATTERNS = new Map(
  TOPICS.map((t) => [t.id, new RegExp(`(?<![a-z0-9가-힣])(?:${t.aliases.map(escapeRegExp).join("|")})(?![a-z0-9])`, "i")]),
);

/** 문서가 속한 주제. 카드는 제목·태그에서 단어로 찾고, 나머지는 태그가 별칭과 같을 때만 */
export function topicsFor(doc: SourceDoc): TopicDef[] {
  if (doc.kind === "card") {
    const text = `${doc.title} ${doc.terms.join(" ")}`;
    return TOPICS.filter((t) => TOPIC_PATTERNS.get(t.id)?.test(text)).slice(0, MAX_TOPICS_PER_CARD);
  }
  const terms = new Set(doc.terms.map(normalizeTerm));
  return TOPICS.filter((t) => t.aliases.some((a) => terms.has(a)));
}

const docId = (d: SourceDoc) => `${d.kind}:${d.slug}`;

/** 문서끼리의 직접 연결 — ["post:a", "project:b"] */
export type DocLink = readonly [string, string];

export function buildGraph(docs: readonly SourceDoc[], docLinks: readonly DocLink[] = []): GraphData {
  const memberships = docs.map((doc) => ({ doc, topics: topicsFor(doc) }));
  const topicIds = new Set(
    TOPICS.filter((t) => {
      const members = memberships.filter((m) => m.topics.includes(t));
      return members.some((m) => m.doc.kind !== "card") || members.length >= MIN_CARDS_FOR_TOPIC;
    }).map((t) => t.id),
  );

  const topicNodes = TOPICS.filter((t) => topicIds.has(t.id)).map((t) => ({
    id: `topic:${t.id}`, kind: "topic" as const, label: t.label, blurb: t.blurb,
  }));
  // 어느 주제에도 안 걸린 카드는 외딴 점이 되므로 뺀다. 글·프로젝트는 항상 남긴다
  const kept = memberships.filter((m) => m.doc.kind !== "card" || m.topics.some((t) => topicIds.has(t.id)));
  const docNodes = kept.map(({ doc }) => ({
    id: docId(doc), kind: doc.kind, label: doc.title, blurb: doc.summary, href: doc.href,
    ...(doc.date ? { date: doc.date } : {}),
  }));

  const bare = [...topicNodes, ...docNodes];
  const indexOf = new Map(bare.map((n, i) => [n.id, i]));
  const keys = new Set<string>();
  const links: [number, number][] = [];
  const connect = (a?: number, b?: number) => {
    if (a === undefined || b === undefined || a === b) return;
    const pair: [number, number] = a < b ? [a, b] : [b, a];
    const key = pair.join("-");
    if (keys.has(key)) return;
    keys.add(key);
    links.push(pair);
  };
  for (const { doc, topics } of kept) {
    for (const t of topics) connect(indexOf.get(`topic:${t.id}`), indexOf.get(docId(doc)));
  }
  for (const [a, b] of docLinks) connect(indexOf.get(a), indexOf.get(b));

  const mass = bare.map((n) => (n.kind === "topic" ? 3 : n.kind === "card" ? 0.6 : 1.6));
  const positions = layout3d(bare.length, links, mass);
  return { nodes: bare.map((n, i) => ({ ...n, pos: positions[i] })), links };
}

/** 노드별 이웃 위치 목록 */
export function neighborsOf(graph: GraphData): number[][] {
  const out: number[][] = graph.nodes.map(() => []);
  for (const [a, b] of graph.links) {
    out[a].push(b);
    out[b].push(a);
  }
  return out;
}
