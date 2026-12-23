import { ceilingAt, TALLEST } from "./home-camera";
import type { Vec3 } from "./layout";

/**
 * 홈 도판(Fig. 02)의 입체 모형. 원판 위에 기둥을 세우고, 점을 기둥 머리 사이에 실로 건다.
 * 무엇을 싣는지는 모른다. 기둥 목록과 점 목록만 받는다(글 데이터를 넣는 쪽은 home-records.ts).
 * 좌표는 빌드 때 한 번 정하고 브라우저는 받아서 그리기만 한다. y 는 위쪽이 +, 원판은 y = 0.
 */
export interface PillarInput {
  id: string;
  name: string;
  /** 기둥 높이가 되는 수. 0 이상 */
  value: number;
  blurb: string;
}

export interface PointInput {
  id: string;
  title: string;
  /** 화면에 그대로 보이는 종류 이름. 처음 나온 순서대로 기호가 정해진다 */
  kind: string;
  /** 이어진 기둥의 id */
  pillars: readonly string[];
  href: string;
}

export interface ModelPillar extends PillarInput {
  /** 기둥 머리. x·z 는 원판 위 자리, y 는 높이 */
  head: Vec3;
  /** points 배열의 위치 */
  points: number[];
}

export interface ModelPoint {
  id: string;
  title: string;
  /** kinds 배열의 위치 */
  kind: number;
  href: string;
  pos: Vec3;
  /** pillars 배열의 위치. 높은 기둥이 앞 */
  pillars: number[];
}

export interface MapModel {
  /** 값이 큰 순서 */
  pillars: ModelPillar[];
  points: ModelPoint[];
  kinds: string[];
  /** 눈금 한 칸이 나타내는 값과 그 높이 */
  tick: { value: number; height: number };
  /** 구슬 크기 배율. 점이 많으면 작아진다 */
  bead: number;
}

const PLAN_RADIUS = 1;
const POST_GAP = 0.4;
const BEAD_GAP = 0.15;
/** 구슬이 원판 가운데에서 벗어날 수 있는 거리 */
const BEAD_REACH = 1.06;
/** 이보다 점이 많으면 구슬과 간격을 줄인다 */
const ROOMY = 45;
const BEAD_MIN = 0.62;
const MAX_TICKS = 15;
const STEPS = 260;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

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

/** 기둥 자리: 같은 점을 나눠 가진 기둥끼리 가깝게, 높은 기둥은 가운데로. 난수 없이 늘 같은 결과가 나온다 */
function placePosts(values: readonly number[], pointsOf: readonly number[][]): Point[] {
  const n = values.length;
  const most = Math.max(...values, 1e-6);
  const wanted = values.map((v) => PLAN_RADIUS * (1 - v / most) ** 0.5);
  const p = values.map((_, i): Point => [Math.cos(i * GOLDEN) * (wanted[i] + 0.02), 0, Math.sin(i * GOLDEN) * (wanted[i] + 0.02)]);
  const shared = pointsOf.map((a) => pointsOf.map((b) => a.filter((d) => b.includes(d)).length));
  for (let step = 0; step < STEPS; step++) {
    const heat = 1 - step / STEPS;
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(p[i][0], p[i][2]) || 1e-6;
      const pull = ((wanted[i] - r) / r) * 0.12 * heat;
      p[i][0] += p[i][0] * pull;
      p[i][2] += p[i][2] * pull;
      for (let j = i + 1; j < n; j++) {
        const tie = (shared[i][j] / Math.max(1, Math.min(pointsOf[i].length, pointsOf[j].length))) * 0.02 * heat;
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
function placeBeads(heads: readonly Vec3[], pillarsOf: readonly number[][], scale: number): Point[] {
  const beads = pillarsOf.map((ps, i): Point => {
    const mean = [0, 1, 2].map((k) => ps.reduce((s, t) => s + heads[t][k], 0) / Math.max(1, ps.length));
    return [mean[0] + Math.cos(i * GOLDEN) * 0.05, mean[1] + 0.06, mean[2] + Math.sin(i * GOLDEN) * 0.05];
  });
  for (let step = 0; step < 80; step++) {
    for (let i = 0; i < beads.length; i++) {
      for (let j = i + 1; j < beads.length; j++) separate(beads[i], beads[j], BEAD_GAP * scale, [0, 1, 2]);
      for (const h of heads) {
        if (beads[i][1] < h[1] + 0.08) separate(beads[i], [h[0], 0, h[2]], 0.1, [0, 2], 1);
      }
      const out = Math.hypot(beads[i][0], beads[i][2]);
      if (out > BEAD_REACH) for (const k of [0, 2]) beads[i][k] *= BEAD_REACH / out;
      // 점이 늘어 서로 밀어내도 천장을 넘지 않는다
      beads[i][1] = Math.min(ceilingAt(Math.min(out, BEAD_REACH)), Math.max(0.08, beads[i][1]));
    }
  }
  return beads;
}

/** 눈금이 MAX_TICKS 칸을 넘지 않는 1·2·5 계열 간격 */
function niceTick(most: number): number {
  for (let base = 1; ; base *= 10) {
    const fit = [1, 2, 5].map((m) => m * base).find((v) => most / v <= MAX_TICKS);
    if (fit) return fit;
  }
}

export function buildMapModel(pillars: readonly PillarInput[], points: readonly PointInput[]): MapModel {
  const sorted = pillars.map((p, i) => ({ p, i })).sort((a, b) => b.p.value - a.p.value || a.i - b.i).map(({ p }) => p);
  const indexOf = new Map(sorted.map((p, i) => [p.id, i]));
  // 이어진 기둥이 없는 점은 걸 곳이 없어 뺀다
  const hung = points
    .map((point) => ({ point, at: [...new Set(point.pillars.flatMap((id) => indexOf.get(id) ?? []))].sort((a, b) => a - b) }))
    .filter(({ at }) => at.length > 0);
  const kinds = [...new Set(hung.map(({ point }) => point.kind))];
  const pillarsOf = hung.map(({ at }) => at);
  const pointsOf = sorted.map((_, t) => hung.flatMap(({ at }, d) => (at.includes(t) ? [d] : [])));
  const most = Math.max(...sorted.map((p) => p.value), 1e-6);
  const perValue = TALLEST / most;
  const bead = round(Math.min(1, Math.max(BEAD_MIN, Math.sqrt(ROOMY / Math.max(1, hung.length)))));

  const posts = placePosts(sorted.map((p) => p.value), pointsOf);
  const heads = posts.map(([x, , z], t): Vec3 => [round(x), round(sorted[t].value * perValue), round(z)]);
  const beads = placeBeads(heads, pillarsOf, bead);
  const tick = niceTick(most);

  return {
    pillars: sorted.map(({ id, name, value, blurb }, t) => ({ id, name, value, blurb, head: heads[t], points: pointsOf[t] })),
    points: hung.map(({ point: { id, title, kind, href } }, d) => ({
      id, title, kind: kinds.indexOf(kind), href, pos: [round(beads[d][0]), round(beads[d][1]), round(beads[d][2])] as const, pillars: pillarsOf[d],
    })),
    kinds,
    tick: { value: tick, height: round(tick * perValue) },
    bead,
  };
}
