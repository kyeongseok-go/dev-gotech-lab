import type { GraphData, NodeKind } from "@/lib/graph/build-graph";
import { projector, type Camera, type Projected } from "@/lib/graph/camera";
import type { Vec3 } from "@/lib/graph/layout";

export interface Palette {
  ink: string;
  muted: string;
  accent: string;
  paper: string;
  font: string;
}

export interface Scene {
  graph: GraphData;
  neighbors: number[][];
  hidden: ReadonlySet<NodeKind>;
  /** 강조할 노드 위치. 없으면 -1 */
  active: number;
  selected: number;
}

const RADIUS: Record<NodeKind, number> = { topic: 5, post: 5, project: 5.5, showcase: 4.5, note: 5, card: 2 };
const DIMMED = 0.13;

const GLOBE_RADIUS = 1.06;
const GLOBE_STEPS = 48;

/** 노드를 감싸는 경위선 — 회전 방향과 앞뒤를 읽게 해 주는 기준틀 */
const GLOBE_LINES: Vec3[][] = [
  ...[-60, -30, 0, 30, 60].map((deg) => {
    const lat = (deg * Math.PI) / 180;
    return ring((t) => [Math.cos(lat) * Math.cos(t), Math.sin(lat), Math.cos(lat) * Math.sin(t)]);
  }),
  ...[0, 30, 60, 90, 120, 150].map((deg) => {
    const lon = (deg * Math.PI) / 180;
    return ring((t) => [Math.cos(t) * Math.cos(lon), Math.sin(t), Math.cos(t) * Math.sin(lon)]);
  }),
];

function ring(at: (t: number) => Vec3): Vec3[] {
  return Array.from({ length: GLOBE_STEPS + 1 }, (_, i) => {
    const [x, y, z] = at((i / GLOBE_STEPS) * Math.PI * 2);
    return [x * GLOBE_RADIUS, y * GLOBE_RADIUS, z * GLOBE_RADIUS];
  });
}

function drawGlobe(ctx: CanvasRenderingContext2D, project: (p: Vec3) => Projected, c: Palette, strength: number) {
  ctx.strokeStyle = c.muted;
  ctx.lineWidth = 0.7;
  for (const line of GLOBE_LINES) {
    const pts = line.map(project);
    // 앞면과 뒷면을 나눠 두 번만 그린다(선분마다 그리면 stroke 호출이 500번을 넘는다)
    for (const front of [false, true]) {
      ctx.globalAlpha = (front ? 0.3 : 0.1) * strength;
      ctx.beginPath();
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].scale >= 1 !== front) continue;
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }
  }
}

export function readPalette(el: HTMLElement): Palette {
  const css = getComputedStyle(el);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    ink: v("--do-on-surface"), muted: v("--do-on-surface-muted"), accent: v("--do-primary"),
    paper: v("--do-page"), font: css.fontFamily,
  };
}

/** 앞(가까운 쪽)은 진하게, 뒤는 흐리게 — 원근만으로는 약한 깊이감을 보탠다 */
const depthAlpha = (scale: number) => Math.min(1, Math.max(0.25, (scale - 0.72) * 1.9));

function drawShape(ctx: CanvasRenderingContext2D, kind: NodeKind, x: number, y: number, r: number, c: Palette) {
  ctx.beginPath();
  if (kind === "project" || kind === "showcase") ctx.rect(x - r, y - r, r * 2, r * 2);
  else if (kind === "note") {
    // 마름모
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
  }
  else ctx.arc(x, y, r, 0, Math.PI * 2);
  if (kind === "topic" || kind === "showcase") {
    // 속이 빈 도형 뒤로 선이 비치지 않게 바탕색으로 먼저 채운다
    ctx.fillStyle = c.paper;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fill();
  }
}

type Box = [number, number, number, number];
const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** 한 프레임을 그리고 노드의 화면 좌표를 돌려준다(숨긴 노드는 null) */
export function drawGraph(
  ctx: CanvasRenderingContext2D, scene: Scene, cam: Camera, width: number, height: number, c: Palette,
): (Projected | null)[] {
  const { graph, neighbors, hidden, active, selected } = scene;
  const project = projector(cam, width, height);
  const points = graph.nodes.map((n) => (hidden.has(n.kind) ? null : project(n.pos)));
  const near = active >= 0 ? new Set([active, ...neighbors[active]]) : null;

  ctx.clearRect(0, 0, width, height);
  drawGlobe(ctx, project, c, near ? 0.45 : 1);
  for (const [a, b] of graph.links) {
    const [p, q] = [points[a], points[b]];
    if (!p || !q) continue;
    const lit = active === a || active === b;
    const faint = graph.nodes[a].kind === "card" || graph.nodes[b].kind === "card" ? 0.3 : 0.75;
    ctx.globalAlpha = lit ? 0.9 : near ? 0.05 : faint * depthAlpha((p.scale + q.scale) / 2);
    ctx.strokeStyle = lit ? c.accent : c.muted;
    ctx.lineWidth = lit ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }

  const order = points.map((_, i) => i).filter((i) => points[i]).sort((i, j) => points[i]!.scale - points[j]!.scale);
  for (const i of order) {
    const p = points[i]!;
    const kind = graph.nodes[i].kind;
    const grow = kind === "topic" ? Math.min(6, Math.sqrt(neighbors[i].length) * 1.1) : 0;
    ctx.globalAlpha = near && !near.has(i) ? DIMMED : depthAlpha(p.scale);
    ctx.fillStyle = ctx.strokeStyle = i === active || i === selected ? c.accent : kind === "card" ? c.muted : c.ink;
    drawShape(ctx, kind, p.x, p.y, (RADIUS[kind] + grow) * p.scale * Math.min(1.35, Math.sqrt(cam.zoom)), c);
  }

  drawLabels(ctx, scene, points, near, width, height, c);
  ctx.globalAlpha = 1;
  return points;
}

function drawLabels(
  ctx: CanvasRenderingContext2D, { graph, neighbors, active }: Scene, points: (Projected | null)[],
  near: ReadonlySet<number> | null, width: number, height: number, c: Palette,
) {
  const compact = width < 640;
  const priority = (i: number) =>
    (i === active ? 1000 : 0) + (graph.nodes[i].kind === "topic" ? 100 : 0) + neighbors[i].length + points[i]!.scale * 10;
  const candidates = points
    .map((_, i) => i)
    .filter((i) => points[i] && (near ? near.has(i) : graph.nodes[i].kind === "topic"))
    .sort((a, b) => priority(b) - priority(a));

  const placed: Box[] = [];
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const i of candidates) {
    const p = points[i]!;
    const isTopic = graph.nodes[i].kind === "topic";
    const size = isTopic ? (compact ? 12 : 13) : compact ? 11 : 12;
    ctx.font = `${isTopic || i === active ? 600 : 400} ${size}px ${c.font}`;
    const text = shorten(graph.nodes[i].label, compact ? 16 : 30);
    const w = ctx.measureText(text).width;
    const gap = 14 * p.scale;
    const x = p.x + gap + w > width - 6 ? p.x - gap - w : p.x + gap;
    const box: Box = [x - 3, p.y - size * 0.8, x + w + 3, p.y + size * 0.8];
    if (box[0] < 0 || box[1] < 0 || box[3] > height || placed.some((b) => overlaps(b, box))) continue;
    placed.push(box);
    ctx.globalAlpha = near ? 1 : Math.max(0.55, depthAlpha(p.scale));
    ctx.strokeStyle = c.paper;
    ctx.lineWidth = 4;
    ctx.strokeText(text, x, p.y);
    ctx.fillStyle = i === active ? c.accent : c.ink;
    ctx.fillText(text, x, p.y);
  }
}

/** 포인터에서 가장 가까운 노드. 가까이 없으면 -1 */
export function pickNode(points: readonly (Projected | null)[], x: number, y: number, reach: number): number {
  let best = -1;
  let bestScore = reach;
  points.forEach((p, i) => {
    if (!p) return;
    const d = Math.hypot(p.x - x, p.y - y) / Math.sqrt(p.scale);
    if (d < bestScore) [best, bestScore] = [i, d];
  });
  return best;
}
