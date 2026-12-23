import { STAGE, VIEWS } from "./home-camera";
import { guessLabelSize, placeLabels, type LabelSlot } from "./home-labels";
import type { HomeModel } from "./home-model";
import { drawModel, type Line, type Pen } from "./home-scene";

/** 처음에 골라 둘 주제 — 기록이 가장 많은 것 */
export const FIRST_TOPIC = 0;

const n = (v: number) => String(Math.round(v * 10) / 10);
const whole = Math.round;
/** 선은 정수 좌표의 상대 이동으로 줄여 HTML 을 가볍게 한다(무대 폭 1000 기준이라 오차는 반 화소 아래) */
function path(line: Line): string {
  const at = line.map((p) => [whole(p.x), whole(p.y)]);
  const steps = at.slice(1).map(([x, y], i) => `${x - at[i][0]} ${y - at[i][1]}`);
  return `M${at[0].join(" ")}l${steps.join(" ").replaceAll(" -", "-")}`;
}

/** 캔버스와 같은 그림을 SVG 문자열로 쓰는 펜. 점은 길이 0 의 둥근/각진 선이라 화면이 작아져도 크기가 같다 */
function svgPen(out: string[]): Pen {
  const op = (alpha: number) => (alpha >= 1 ? "" : ` opacity="${Math.round(alpha * 100) / 100}"`);
  return {
    stroke: (lines, tone, alpha, width) => out.push(`<path class="s-${tone}" stroke-width="${width}"${op(alpha)} d="${lines.map(path).join("")}"/>`),
    fill: (line, tone, alpha) => out.push(`<path class="f-${tone}"${op(alpha)} d="${path(line)}Z"/>`),
    dot: (at, r, tone, alpha, square) =>
      out.push(`<path class="s-${tone}" stroke-linecap="${square ? "square" : "round"}" style="--r:${n(r * 2)}px"${op(alpha)} d="M${n(at.x)} ${n(at.y)}h0"/>`),
    note: (at, text, alpha) => out.push(`<text${op(alpha)} x="${whole(at.x)}" y="${whole(at.y)}">${text}</text>`),
  };
}

export interface StaticModel {
  svg: string;
  /** 기둥 머리 자리(%)와, 넓은 화면·좁은 화면에서 이름표가 붙을 쪽 */
  labels: { left: number; top: number; wide: LabelSlot; narrow: LabelSlot }[];
}

/** 자바스크립트가 오기 전에 보여 줄 정지 도판 */
export function renderStaticModel(model: HomeModel): StaticModel {
  const out: string[] = [];
  const { heads } = drawModel(svgPen(out), model, VIEWS.model, STAGE.width, STAGE.height, { topic: FIRST_TOPIC, doc: -1 });
  const sizes = model.topics.map((t) => guessLabelSize(t.label));
  const weight = model.topics.map((t) => t.docs.length);
  const slotsAt = (width: number) => {
    const k = width / STAGE.width;
    return placeLabels(heads.map((h) => ({ ...h, x: h.x * k, y: h.y * k })), sizes, weight, width, FIRST_TOPIC);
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
