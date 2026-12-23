import { neighborsOf, type GraphData, type NodeKind } from "./build-graph";
import { TALLEST } from "./home-camera";
import type { Vec3 } from "./layout";

/**
 * 홈 도판(Fig. 02)의 입체 모형 데이터.
 * 주제 = 원판 위 기둥(높이 = 이어진 기록 수), 기록 = 기둥 머리 사이에 실로 걸린 구슬.
 * 좌표는 빌드 때 한 번 정하고 브라우저는 받아서 그리기만 한다. y 는 위쪽이 +, 원판은 y = 0.
 */
export interface ModelTopic {
  id: string;
  label: string;
  blurb: string;
  /** 기둥 머리. x·z 는 원판 위 자리, y 는 높이 */
  head: Vec3;
  /** docs 배열의 위치 */
  docs: number[];
}

export interface ModelDoc {
  kind: Exclude<NodeKind, "topic" | "card">;
  title: string;
  href: string;
  date?: string;
  pos: Vec3;
  /** topics 배열의 위치. 기록이 많은 주제가 앞 */
  topics: number[];
}

export interface HomeModel {
  /** 기록 한 건이 올리는 기둥 높이 — 눈금자도 같은 값을 쓴다 */
  step: number;
  topics: ModelTopic[];
  docs: ModelDoc[];
}

const PLAN_RADIUS = 1;
const POST_GAP = 0.4;
const BEAD_GAP = 0.15;
const STEPS = 260;

type Point = [number, number, number];
const round = (v: number) => Math.round(v * 1000) / 1000;

/** 두 점이 gap 보다 가까우면 서로 밀어낸다(지역 좌표를 직접 고친다) */
function separate(a: Point, b: Point, gap: number, axes: readonly number[], share = 0.5) {
  const d = axes.map((k) => a[k] - b[k]);
  const dist = Math.hypot(...d) || 1e-6;
  if (dist >= gap) return;
  const push = ((gap - dist) / dist) * share;
  axes.forEach((k, i) => {
    a[k] += d[i] * push;
    b[k] -= d[i] * push;
  });
}

/** 기둥 자리: 같은 기록을 나눠 가진 주제끼리 가깝게, 기록이 많은 주제는 가운데로 */
function placePosts(starts: readonly Vec3[], docsOf: readonly number[][]): Point[] {
  const n = starts.length;
  const p = starts.map(([x, , z]): Point => [x, 0, z]);
  const most = Math.max(1, ...docsOf.map((d) => d.length));
  const shared = docsOf.map((a) => docsOf.map((b) => a.filter((d) => b.includes(d)).length));
  for (let step = 0; step < STEPS; step++) {
    const heat = 1 - step / STEPS;
    for (let i = 0; i < n; i++) {
      const wanted = PLAN_RADIUS * (1 - docsOf[i].length / most) ** 0.5;
      const r = Math.hypot(p[i][0], p[i][2]) || 1e-6;
      const pull = ((wanted - r) / r) * 0.12 * heat;
      p[i][0] += p[i][0] * pull;
      p[i][2] += p[i][2] * pull;
      for (let j = i + 1; j < n; j++) {
        const tie = (shared[i][j] / Math.min(docsOf[i].length, docsOf[j].length)) * 0.02 * heat;
        for (const k of [0, 2]) {
          const gap = p[j][k] - p[i][k];
          p[i][k] += gap * tie;
          p[j][k] -= gap * tie;
        }
        separate(p[i], p[j], POST_GAP, [0, 2]);
      }
      const out = Math.hypot(p[i][0], p[i][2]);
      if (out > PLAN_RADIUS) for (const k of [0, 2]) p[i][k] *= PLAN_RADIUS / out;
    }
  }
  return p;
}

/** 구슬 자리: 이어진 기둥 머리들의 가운데. 서로, 그리고 기둥과 겹치지 않게 조금씩 비킨다 */
function placeBeads(heads: readonly Vec3[], topicsOf: readonly number[][]): Point[] {
  const beads = topicsOf.map((ts, i): Point => {
    const mean = [0, 1, 2].map((k) => ts.reduce((s, t) => s + heads[t][k], 0) / Math.max(1, ts.length));
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    return [mean[0] + Math.cos(angle) * 0.05, mean[1] + 0.06, mean[2] + Math.sin(angle) * 0.05];
  });
  for (let step = 0; step < 80; step++) {
    for (let i = 0; i < beads.length; i++) {
      for (let j = i + 1; j < beads.length; j++) separate(beads[i], beads[j], BEAD_GAP, [0, 1, 2]);
      for (const h of heads) {
        if (beads[i][1] < h[1] + 0.08) separate(beads[i], [h[0], 0, h[2]], 0.1, [0, 2], 1);
      }
      beads[i][1] = Math.max(0.08, beads[i][1]);
    }
  }
  return beads;
}

export function buildHomeModel(graph: GraphData): HomeModel {
  const neighbors = neighborsOf(graph);
  const isDoc = (i: number) => graph.nodes[i].kind !== "topic" && graph.nodes[i].kind !== "card";
  const topicNodes = graph.nodes
    .map((_, i) => i)
    .filter((i) => graph.nodes[i].kind === "topic" && neighbors[i].some(isDoc))
    .sort((a, b) => neighbors[b].filter(isDoc).length - neighbors[a].filter(isDoc).length || a - b);
  // 주제가 없는 기록은 걸 기둥이 없어 뺀다(e2e/graph.spec.ts 가 그런 글이 없는지 지킨다)
  const docNodes = graph.nodes.map((_, i) => i).filter((i) => isDoc(i) && neighbors[i].some((j) => topicNodes.includes(j)));
  const topicsOf = docNodes.map((i) => topicNodes.map((_, t) => t).filter((t) => neighbors[i].includes(topicNodes[t])));
  const docsOf = topicNodes.map((_, t) => docNodes.map((_, d) => d).filter((d) => topicsOf[d].includes(t)));

  const step = TALLEST / Math.max(1, ...docsOf.map((d) => d.length));
  const posts = placePosts(topicNodes.map((i) => graph.nodes[i].pos), docsOf);
  const heads = posts.map(([x, , z], t): Vec3 => [round(x), round(docsOf[t].length * step), round(z)]);
  const beads = placeBeads(heads, topicsOf);

  return {
    step,
    topics: topicNodes.map((i, t) => {
      const { id, label, blurb } = graph.nodes[i];
      return { id, label, blurb, head: heads[t], docs: docsOf[t] };
    }),
    docs: docNodes.map((i, d) => {
      const { kind, label, href, date } = graph.nodes[i];
      const [x, y, z] = beads[d];
      return {
        kind: kind as ModelDoc["kind"], title: label, href: href!, ...(date ? { date } : {}),
        pos: [round(x), round(y), round(z)] as const, topics: topicsOf[d],
      };
    }),
  };
}
