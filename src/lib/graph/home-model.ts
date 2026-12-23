import { PLAN_RADIUS, TALLEST } from "./home-camera";
import type { Vec3 } from "./layout";

/**
 * 입체 모형(Fig. 02). 원판 위에 기둥을 세우고, 점을 대표 기둥 둘레에 감아 올린다.
 * 무엇을 싣는지는 모른다. 기둥 목록과 점 목록만 받는다.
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
  /** 제목 위에 작게 적는 말(종류 등) */
  note: string;
  /** 기호 번호. home-marks.ts 참고 */
  mark: number;
  /** 이어진 기둥의 id. 첫 번째가 이 점을 매다는 대표 기둥 */
  pillars: readonly string[];
  href: string;
}

export interface ModelPillar extends PillarInput {
  /** 기둥 머리. x·z 는 원판 위 자리, y 는 높이 */
  head: Vec3;
  /** points 배열의 위치. 이 기둥에 매달린 점이 먼저, 실로만 이어진 점이 뒤 */
  points: number[];
}

export interface ModelPoint {
  id: string;
  title: string;
  note: string;
  mark: number;
  href: string;
  pos: Vec3;
  /** pillars 배열의 위치. 첫 번째가 대표 기둥 */
  pillars: number[];
}

export interface MapModel {
  /** 값이 큰 순서 */
  pillars: ModelPillar[];
  points: ModelPoint[];
  /** 눈금 한 칸이 나타내는 값과 그 높이 */
  tick: { value: number; height: number };
}

const MAX_TICKS = 8;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** 구슬이 기둥에서 떨어진 거리. 한 칸씩 번갈아 안팎으로 놓아 위아래 이웃과 덜 겹친다 */
const COIL = [0.12, 0.17] as const;
/** 감아 올린 구슬의 위아래 간격 상한 */
const COIL_STEP = 0.15;
/** 기둥 머리에서 첫 구슬까지, 원판에서 마지막 구슬까지 */
const COIL_TOP = 0.06;
const COIL_FLOOR = 0.07;

type Plan = [number, number];
const round = (v: number) => Math.round(v * 1000) / 1000;

/** 기둥 자리: 높은 기둥이 가운데, 나머지는 해바라기씨처럼 고르게 퍼진다 */
function placePosts(n: number): Plan[] {
  return Array.from({ length: n }, (_, i): Plan => {
    const r = PLAN_RADIUS * Math.sqrt(i / Math.max(1, n - 1));
    return [Math.cos(i * GOLDEN) * r, Math.sin(i * GOLDEN) * r];
  });
}

/** 기둥 하나에 매달린 k 번째 구슬. 머리 바로 아래부터 나선으로 감아 내려간다 */
function coil([x, y, z]: Vec3, pillar: number, k: number, count: number): Vec3 {
  const span = Math.max(0, y - COIL_TOP - COIL_FLOOR);
  const step = Math.min(COIL_STEP, span / Math.max(1, count - 1));
  const angle = pillar + k * GOLDEN;
  const r = COIL[k % COIL.length];
  return [round(x + Math.cos(angle) * r), round(Math.max(COIL_FLOOR, y - COIL_TOP - k * step)), round(z + Math.sin(angle) * r)];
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
    .map((point) => ({ point, at: [...new Set(point.pillars.flatMap((id) => indexOf.get(id) ?? []))] }))
    .filter(({ at }) => at.length > 0);
  const where = (test: (at: number[]) => boolean) => hung.flatMap(({ at }, d) => (test(at) ? [d] : []));
  const owned = sorted.map((_, t) => where((at) => at[0] === t));
  const linked = sorted.map((_, t) => where((at) => at.indexOf(t) > 0));

  const most = Math.max(...sorted.map((p) => p.value), 1e-6);
  const perValue = TALLEST / most;
  const heads = placePosts(sorted.length).map(([x, z], t): Vec3 => [round(x), round(sorted[t].value * perValue), round(z)]);
  const tick = niceTick(most);

  return {
    pillars: sorted.map(({ id, name, value, blurb }, t) => ({ id, name, value, blurb, head: heads[t], points: [...owned[t], ...linked[t]] })),
    points: hung.map(({ point: { id, title, note, mark, href }, at }, d) => {
      const mates = owned[at[0]];
      return { id, title, note, mark, href, pos: coil(heads[at[0]], at[0], mates.indexOf(d), mates.length), pillars: at };
    }),
    tick: { value: tick, height: round(tick * perValue) },
  };
}
