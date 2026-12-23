import { STAGE, VIEWS } from "./home-camera";
import { guessLabelSize, labelWeights, placeLabels, slotInside } from "./home-labels";
import type { MapModel } from "./home-model";
import { drawModel, type Line, type Pen } from "./home-scene";

/** 처음에 골라 둘 기둥 — 가장 높은 것 */
export const FIRST_PILLAR = 0;

const n = (v: number) => String(Math.round(v * 10) / 10);
const whole = Math.round;
/** 선은 정수 좌표의 상대 이동으로 줄여 HTML 을 가볍게 한다(무대 폭 1000 기준이라 오차는 반 화소 아래) */
function path(line: Line): string {
  const at = line.map((p) => [whole(p.x), whole(p.y)]);
  const steps = at.slice(1).map(([x, y], i) => `${x - at[i][0]} ${y - at[i][1]}`);
  return `M${at[0].join(" ")}l${steps.join(" ").replaceAll(" -", "-")}`;
}

/** 눕힌 원은 원근 투영을 거쳐도 가로로 놓인 타원이라 호 두 개면 된다 */
function ellipse(line: Line): string {
  const [xs, ys] = [line.map((p) => p.x), line.map((p) => p.y)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [rx, ry] = [(right - left) / 2, (bottom - top) / 2].map(n);
  return `M${n(left)} ${n((top + bottom) / 2)}a${rx} ${ry} 0 1 0 ${n(right - left)} 0a${rx} ${ry} 0 1 0-${n(right - left)} 0`;
}

/** 캔버스와 같은 그림을 SVG 문자열로 쓰는 펜. 점은 길이 0 의 둥근/각진 선이라 화면이 작아져도 크기가 같다 */
function svgPen(out: string[]): Pen {
  const op = (alpha: number) => (alpha >= 1 ? "" : ` opacity="${String(Math.round(alpha * 100) / 100).slice(1)}"`);
  return {
    stroke: (lines, tone, alpha, width) => out.push(`<path class="s-${tone}" stroke-width="${width}"${op(alpha)} d="${lines.map(path).join("")}"/>`),
    fill: (line, tone, alpha) => out.push(`<path class="f-${tone}"${op(alpha)} d="${path(line)}Z"/>`),
    ring: (line, tone, alpha, width) =>
      out.push(width ? `<path class="s-${tone}" stroke-width="${width}"${op(alpha)} d="${ellipse(line)}"/>` : `<path class="f-${tone}"${op(alpha)} d="${ellipse(line)}"/>`),
    dot: (at, r, tone, alpha, square) =>
      out.push(`<path class="s-${tone}${square ? " q" : ""}" style="--r:${n(r * 2)}px"${op(alpha)} d="M${n(at.x)} ${n(at.y)}h0"/>`),
    note: (at, text, alpha) => out.push(`<text${op(alpha)} x="${whole(at.x)}" y="${whole(at.y)}">${text}</text>`),
  };
}

/** 이름표가 붙을 쪽과, 처음에 보일지. 숨은 이름표도 고르면 그 자리에 나타난다 */
export interface StaticSlot {
  slot: 0 | 1 | 2;
  isShown: boolean;
}

export interface StaticModel {
  svg: string;
  /** 기둥 머리 자리(%)와, 넓은 화면·좁은 화면에서 이름표가 붙을 쪽 */
  labels: { left: number; top: number; wide: StaticSlot; narrow: StaticSlot }[];
}

/** 자바스크립트가 오기 전에 보여 줄 정지 도판 */
export function renderStaticModel(model: MapModel): StaticModel {
  const out: string[] = [];
  const { heads } = drawModel(svgPen(out), model, VIEWS.model, STAGE.width, STAGE.height, { pillar: FIRST_PILLAR, point: -1 });
  const sizes = model.pillars.map((p) => guessLabelSize(p.name));
  const weight = labelWeights(model);
  const slotsAt = (width: number) => {
    const k = width / STAGE.width;
    const scaled = heads.map((h) => ({ ...h, x: h.x * k, y: h.y * k }));
    return placeLabels(scaled, sizes, weight, width, FIRST_PILLAR).map((slot, i): StaticSlot =>
      slot >= 0 ? { slot: slot as StaticSlot["slot"], isShown: true } : { slot: slotInside(scaled[i].x, sizes[i], width), isShown: false },
    );
  };
  const [wide, narrow] = [slotsAt(680), slotsAt(340)];
  return {
    svg: out.join(""),
    labels: heads.map((h, i) => ({
      left: Math.round((h.x / STAGE.width) * 1e4) / 100, top: Math.round((h.y / STAGE.height) * 1e4) / 100,
      wide: wide[i], narrow: narrow[i],
    })),
  };
}
