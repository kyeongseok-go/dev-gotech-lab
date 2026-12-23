import { DISC, modelProjector, THICK, type ModelCamera, type Spot } from "./home-camera";
import type { MapModel } from "./home-model";
import type { Vec3 } from "./layout";

/** 색 이름. 실제 값은 home-graph.css 의 --km-* 토큰 */
export type Tone = "ink" | "muted" | "accent" | "paper" | "board" | "edge" | "grid" | "shadow" | "dim";
export type Shape = "round" | "square" | "diamond";
export type Line = readonly { x: number; y: number }[];

/** 같은 그림을 서버에서는 SVG, 브라우저에서는 캔버스로 그리게 하는 펜. 굵기와 반지름은 화면 px */
export interface Pen {
  stroke(lines: readonly Line[], tone: Tone, alpha: number, width: number): void;
  fill(line: Line, tone: Tone, alpha: number): void;
  /** 원판 둘레처럼 눕힌 원. width 가 없으면 안을 채운다 */
  ring(line: Line, tone: Tone, alpha: number, width?: number): void;
  dot(at: { x: number; y: number }, r: number, tone: Tone, alpha: number, shape?: Shape): void;
  /** 눈금 숫자. 좁은 화면에서는 생략된다 */
  note(at: { x: number; y: number }, text: string, alpha: number): void;
}

export interface ScenePose {
  /** 고른 기둥. 없으면 -1 */
  pillar: number;
  /** 짚은 점. 없으면 -1 */
  point: number;
  /** 조립 진행도 0..1. 없으면 다 조립된 상태 */
  rise?: readonly number[];
  land?: readonly number[];
}

export interface SceneSpots {
  heads: Spot[];
  beads: Spot[];
}

const TURN = Math.PI * 2;
const GRID_STEP = 0.2;
/** 눈금자가 선 자리(원판 가장자리 각도) */
const RULER_AT = 2.55;
/** 화면 기준으로 고정된 빛. 모형이 돌아도 그림자는 늘 오른쪽 뒤로 눕는다 */
const SHADOW = { x: 0.62, z: -0.3 };

const circle = (r: number, y: number, steps = 72): Vec3[] =>
  Array.from({ length: steps + 1 }, (_, i) => [Math.cos((i / steps) * TURN) * r, y, Math.sin((i / steps) * TURN) * r]);

const RIM = circle(DISC, 0);
const RIM_BELOW = circle(DISC, -THICK);
const INNER = circle(DISC * 0.93, 0);

const GRID: Vec3[][] = Array.from({ length: 11 }, (_, i) => (i - 5) * GRID_STEP).flatMap((c): Vec3[][] => {
  const half = Math.sqrt((DISC * 0.93) ** 2 - c * c);
  return [[[c, 0, -half], [c, 0, half]], [[-half, 0, c], [half, 0, c]]];
});

/** 원판 둘레의 각도 눈금: 10도마다, 30도마다 길게 */
const DEGREES: Vec3[][] = Array.from({ length: 36 }, (_, i) => {
  const [c, s] = [Math.cos((i / 36) * TURN), Math.sin((i / 36) * TURN)];
  const inner = DISC * (i % 3 === 0 ? 0.93 : 0.965);
  return [[c * inner, 0, s * inner], [c * DISC, 0, s * DISC]];
});

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 뒤로 갈수록 흐리게. 0.05 단위로 끊어 같은 진하기의 선을 한 번에 긋는다 */
const fade = (depth: number) => Math.round(Math.min(1, Math.max(0.3, 0.66 + depth * 0.36)) * 20) / 20;

/** 조립 전 구슬 자리 — 원판 위에 고르게 흩어 둔다 */
function scattered(i: number, n: number): Vec3 {
  const r = DISC * 0.88 * Math.sqrt((i + 0.5) / n);
  const angle = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(angle) * r, 0.04, Math.sin(angle) * r];
}

function drawBoard(pen: Pen, project: (p: Vec3) => Spot) {
  const top = RIM.map(project);
  const below = RIM_BELOW.map(project);
  const side = (line: Spot[]) => [line.reduce((a, b) => (b.x < a.x ? b : a)), line.reduce((a, b) => (b.x > a.x ? b : a))];
  const [[l, r], [lowL, lowR]] = [side(top), side(below)];
  pen.ring(below, "edge", 1);
  pen.fill([l, r, lowR, lowL], "edge", 1);
  pen.ring(below, "ink", 0.55, 1);
  pen.ring(top, "board", 1);
  pen.stroke(GRID.map((g) => g.map(project)), "grid", 1, 1);
  pen.ring(INNER.map(project), "ink", 0.22, 1);
  pen.stroke(DEGREES.map((d) => d.map(project)), "ink", 0.5, 1);
  pen.ring(top, "ink", 1, 1.25);
}

/** 원판 가장자리에 선 눈금자. 다섯 칸마다 값을 적는다 */
function drawRuler(pen: Pen, project: (p: Vec3) => Spot, { tick, pillars }: MapModel) {
  const count = Math.floor((pillars[0]?.value ?? 0) / tick.value);
  const [x, z] = [Math.cos(RULER_AT) * DISC * 0.965, Math.sin(RULER_AT) * DISC * 0.965];
  const at = (n: number) => project([x, n * tick.height, z]);
  const ticks = Array.from({ length: count + 1 }, (_, n) => {
    const p = at(n);
    return [p, { x: p.x - (n % 5 === 0 ? 11 : 5), y: p.y }];
  });
  const alpha = fade(at(0).depth) * 0.7;
  pen.stroke([[at(0), at(count)], ...ticks], "ink", alpha, 1);
  for (let n = 5; n <= count; n += 5) {
    const p = at(n);
    pen.note({ x: p.x - 16, y: p.y }, String(n * tick.value), alpha);
  }
}

/** 기둥 그림자만 그린다. 구슬 그림자까지 두면 판 위의 회색 점이 진짜 점처럼 보인다 */
function drawShadows(pen: Pen, project: (p: Vec3) => Spot, cam: ModelCamera, heads: readonly Vec3[]) {
  const [c, s] = [Math.cos(cam.yaw), Math.sin(cam.yaw)];
  const dir = [SHADOW.x * c - SHADOW.z * s, SHADOW.x * s + SHADOW.z * c];
  const cast = ([x, y, z]: Vec3): Vec3 => {
    const to = (t: number): Vec3 => [x + dir[0] * y * t, 0, z + dir[1] * y * t];
    const limit = DISC * 0.985;
    let t = 1;
    while (t > 0 && Math.hypot(to(t)[0], to(t)[2]) > limit) t -= 0.05;
    return to(Math.max(0, t));
  };
  pen.stroke(heads.map((h) => [project([h[0], 0, h[2]]), project(cast(h))]), "shadow", 1, 3);
}

/**
 * 구슬을 매단 짧은 가지와, 다른 기둥으로 가는 실. 색·진하기·굵기별로 묶어 긋는다.
 * 고른 기둥(또는 짚은 점)에 걸린 것만 또렷하고 나머지는 있다는 것만 알 만큼 옅다
 */
function drawThreads(pen: Pen, model: MapModel, project: (p: Vec3) => Spot, beads: readonly Vec3[], spots: SceneSpots, pose: ScenePose, land: (d: number) => number) {
  const batches = new Map<string, { tone: Tone; alpha: number; width: number; lines: Line[] }>();
  const add = (tone: Tone, strength: number, width: number, line: Line) => {
    const alpha = Math.round(strength * 20) / 20;
    if (alpha <= 0) return;
    const key = `${tone}${alpha}${width}`;
    const batch = batches.get(key) ?? { tone, alpha, width, lines: [] };
    batches.set(key, batch);
    batch.lines.push(line);
  };
  model.points.forEach((point, d) => {
    const [home, ...others] = point.pillars;
    const bead = spots.beads[d];
    const isPointed = pose.point === d;
    const [x, , z] = model.pillars[home].head;
    const isLit = isPointed || (pose.point < 0 && home === pose.pillar);
    add(isLit ? "accent" : "ink", land(d) ** 3 * (isLit ? 1 : 0.35 * fade(bead.depth)), isLit ? 1.4 : 1, [bead, project([x, beads[d][1], z])]);
    for (const t of others) {
      const isThreadLit = isPointed || (pose.point < 0 && (t === pose.pillar || home === pose.pillar));
      add(isThreadLit ? "accent" : "ink", land(d) ** 3 * (isThreadLit ? 0.75 : 0.1), isThreadLit ? 1.1 : 0.9, [bead, spots.heads[t]]);
    }
  });
  const order = [...batches.values()].sort((a, b) => a.width - b.width);
  for (const { tone, alpha, width, lines } of order) pen.stroke(lines, tone, alpha, width);
}

function drawPost(pen: Pen, project: (p: Vec3) => Spot, head: Vec3, spot: Spot, tick: number, isChosen: boolean) {
  const [x, y, z] = head;
  const foot = project([x, 0, z]);
  const alpha = fade(spot.depth);
  const tone: Tone = isChosen ? "accent" : "ink";
  pen.dot(foot, 2.2, tone, alpha);
  pen.stroke([[foot, spot]], tone, alpha, isChosen ? 2.6 : 1.7);
  // 표척처럼 눈금 한 칸마다 새긴 금
  const notches = Array.from({ length: Math.max(0, Math.ceil(y / tick - 0.05) - 1) }, (_, n) => {
    const p = project([x, tick * (n + 1), z]);
    return [{ x: p.x - 3.5, y: p.y }, { x: p.x + 3.5, y: p.y }];
  });
  if (notches.length) pen.stroke(notches, tone, alpha, 1);
  const r = 5.2 * spot.s;
  pen.dot(spot, r, isChosen ? "accent" : "ink", alpha);
  pen.dot(spot, r - 1.7, "paper", 1);
}

const SHAPES: readonly Shape[] = ["round", "square", "square", "diamond"];

function drawBead(pen: Pen, mark: number, spot: Spot, tone: Tone, grow: number) {
  const shape = SHAPES[mark] ?? "round";
  const r = (shape === "round" ? 4.8 : 4.3) * spot.s * grow;
  // 뒤의 실이 비치지 않게 종이색 테를 먼저 두른다
  pen.dot(spot, r + 1.6, "paper", 1, shape);
  pen.dot(spot, r, tone, 1, shape);
  if (mark === 2) pen.dot(spot, r - 1.7, "paper", 1, shape);
}

/** 모형 한 장면을 그리고 기둥 머리와 구슬의 화면 자리를 돌려준다 */
export function drawModel(pen: Pen, model: MapModel, cam: ModelCamera, width: number, height: number, pose: ScenePose): SceneSpots {
  const project = modelProjector(cam, width, height);
  const land = (d: number) => pose.land?.[d] ?? 1;
  const heads = model.pillars.map(({ head: [x, y, z] }, t): Vec3 => [x, y * (pose.rise?.[t] ?? 1), z]);
  const beads = model.points.map(({ pos }, d): Vec3 => {
    const t = land(d);
    if (t >= 1) return pos;
    const from = scattered(d, model.points.length);
    return [lerp(from[0], pos[0], t), lerp(from[1], pos[1], t), lerp(from[2], pos[2], t)];
  });
  const spots: SceneSpots = { heads: heads.map(project), beads: beads.map(project) };

  drawBoard(pen, project);
  drawShadows(pen, project, cam, heads);
  drawRuler(pen, project, model);
  drawThreads(pen, model, project, beads, spots, pose, land);

  const items = [
    ...spots.heads.map((s, i) => ({ depth: s.depth, i, isPost: true })),
    ...spots.beads.map((s, i) => ({ depth: s.depth, i, isPost: false })),
  ].sort((a, b) => a.depth - b.depth);
  for (const { i, isPost } of items) {
    if (isPost) {
      drawPost(pen, project, heads[i], spots.heads[i], model.tick.height, i === pose.pillar);
      continue;
    }
    const { mark, pillars } = model.points[i];
    const isPointed = i === pose.point;
    drawBead(pen, mark, spots.beads[i], isPointed ? "accent" : pillars.includes(pose.pillar) ? "ink" : "dim", isPointed ? 1.5 : 1);
  }
  return spots;
}

/** 진행 시간(ms)에 따른 조립 상태. 기둥이 차례로 서고, 구슬이 자기 기둥으로 모여 실에 걸린다 */
export function assembly(model: MapModel, ms: number): { rise: number[]; land: number[]; done: boolean } {
  const ease = (from: number, span: number) => 1 - (1 - Math.min(1, Math.max(0, (ms - from) / span))) ** 4;
  const rise = model.pillars.map((_, t) => ease(t * 45, 900));
  const land = model.points.map(({ pillars }, d) => ease(350 + pillars[0] * 60 + (d % 12) * 45, 1000));
  return { rise, land, done: [...rise, ...land].every((v) => v >= 1) };
}
