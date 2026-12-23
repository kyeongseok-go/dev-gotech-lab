import type { Spot } from "./home-camera";

export interface LabelSize {
  w: number;
  h: number;
}

/** 이름표가 기둥 머리의 어느 쪽에 붙는지. 0 위, 1 오른쪽, 2 왼쪽, -1 자리가 없어 숨김 */
export type LabelSlot = -1 | 0 | 1 | 2;
const SLOTS: readonly LabelSlot[] = [0, 1, 2];

/** 기둥 머리와 이름표 사이 */
export const LABEL_LIFT = 10;
const NARROW = 480;
/** 좁은 화면에서는 이름표 사이를 더 비워 모형이 덮이지 않게 한다 */
const marginFor = (width: number) => (width < NARROW ? 8 : 2);

/** 서버에서는 글자 폭을 잴 수 없어 어림한다(한글 12px, 영문 7px, 여백과 숫자 34px) */
export function guessLabelSize(label: string): LabelSize {
  const w = [...label].reduce((sum, ch) => sum + (ch > "\u2e80" ? 12 : ch === " " ? 3.5 : 7), 34);
  return { w, h: 24 };
}

/** 기둥 머리에서 이름표 가운데까지 */
export function labelOffset(slot: LabelSlot, { w, h }: LabelSize): { x: number; y: number } {
  if (slot === 1) return { x: LABEL_LIFT + w / 2, y: 0 };
  if (slot === 2) return { x: -LABEL_LIFT - w / 2, y: 0 };
  return { x: 0, y: -LABEL_LIFT - h / 2 };
}

export const clampLabel = (x: number, w: number, width: number) => Math.min(width - w / 2, Math.max(w / 2, x));

/**
 * 겹치지 않는 이름표만 남긴다. 고른 주제 → 이미 보이던 것 → 기록이 많고 앞에 있는 것 순으로 자리를 주고,
 * 위가 막히면 옆에 붙인다. 보이던 자리를 우대해야 천천히 돌 때 이름표가 깜빡이지 않는다.
 */
export function placeLabels(
  heads: readonly Spot[], sizes: readonly LabelSize[], weight: readonly number[], width: number, chosen: number, before?: readonly LabelSlot[],
): LabelSlot[] {
  const rank = heads.map((h, i) => (i === chosen ? 1000 : 0) + ((before?.[i] ?? -1) >= 0 ? 4 : 0) + weight[i] + h.depth * 3);
  const order = heads.map((_, i) => i).sort((a, b) => rank[b] - rank[a]);
  const boxes: [number, number, number, number][] = [];
  const margin = marginFor(width);
  const placed = heads.map((): LabelSlot => -1);
  for (const i of order) {
    const { w, h } = sizes[i];
    const last = before?.[i] ?? -1;
    const tries = last > 0 ? [last, ...SLOTS.filter((s) => s !== last)] : SLOTS;
    for (const slot of tries) {
      const to = labelOffset(slot, sizes[i]);
      const [x, y] = [heads[i].x + to.x, heads[i].y + to.y];
      const isInside = x - w / 2 >= 0 && x + w / 2 <= width;
      if (!isInside && i !== chosen) continue;
      const cx = clampLabel(x, w, width);
      const box: [number, number, number, number] = [cx - w / 2 - margin, y - h / 2 - margin, cx + w / 2 + margin, y + h / 2 + margin];
      if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box);
      placed[i] = slot;
      break;
    }
  }
  return placed;
}
