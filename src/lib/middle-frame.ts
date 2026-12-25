/**
 * 3D 노트북 시안에서 화면이 뒤집히며 덮개나 키보드판을 뚫는 자리를 옆모습으로 계산한다.
 * 식은 원고와 함께 만든 파이썬 모형(flip_model.py, room_model.py)과 같다. 시안 첫 판(2026-12-25 오전)의 치수와 시간표다.
 */
export type Plan = "first" | "room";
export type Plate = "덮개" | "키보드판";

/** 노트북 앞뒤 길이. 아래 값은 모두 이 자로 잰다 */
export const DEPTH = 2.25;
export const HALF_SCREEN = (DEPTH - 0.03) / 2;
const HALF_THICKNESS = 0.015;
/** "먼저 벌리기"에서 판이 맞닿지 않게 두는 여유 */
const SPARE = 0.01;

export const PLAN_NAMES: Record<Plan, string> = { first: "처음 판", room: "먼저 벌리기" };
/** 그림이 다루는 스크롤 구간과 화면이 돌기 시작하는 자리 (%) */
export const RANGE = { from: 27, to: 44, turnFrom: 31 };

const progress = (scroll: number, from: number, to: number) => Math.min(1, Math.max(0, (scroll - from) / (to - from)));
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const reachOf = (angle: number) => HALF_SCREEN * Math.sin(angle) + HALF_THICKNESS * Math.abs(Math.cos(angle));
const isFlat = (angle: number) => angle === 0 || angle === Math.PI;

export interface Pose {
  /** 화면이 돈 각도 (라디안) */
  angle: number;
  /** 화면 가운데에서 덮개까지, 키보드판까지의 거리 */
  up: number;
  down: number;
}

/** 스크롤 위치(%)에서의 모습. 같은 위치면 언제나 같다 */
export function poseAt(scroll: number, plan: Plan): Pose {
  const open = ease(progress(scroll, RANGE.from, RANGE.to));
  const angle = Math.PI * ease(progress(scroll, RANGE.turnFrom, RANGE.to));
  const first = { angle, up: 0.62 * open + 0.005, down: 1.06 * 0.74 * open + 0.02 };
  if (plan === "first" || isFlat(angle)) return first;
  const need = reachOf(angle) + SPARE;
  return { angle, up: Math.max(first.up, need), down: Math.max(first.down, need) };
}

/** 뚫은 판. 닫혀 붙어 있을 때의 맞닿음은 세지 않는다 */
export function piercedPlates({ angle, up, down }: Pose): Plate[] {
  if (isFlat(angle)) return [];
  const reach = reachOf(angle);
  return [...(reach > up ? (["덮개"] as const) : []), ...(reach > down ? (["키보드판"] as const) : [])];
}

/** 0.1% 간격으로 살펴 뚫는 구간의 처음과 끝을 찾는다 */
export function piercedSpan(plan: Plan): { from: number; to: number } | null {
  const hits = Array.from({ length: (RANGE.to - RANGE.from) * 10 + 1 }, (_, i) => (RANGE.from * 10 + i) / 10).filter((scroll) => piercedPlates(poseAt(scroll, plan)).length > 0);
  return hits.length > 0 ? { from: hits[0], to: hits[hits.length - 1] } : null;
}

/** 처음부터 끝까지 every% 마다 찍을 때의 자리와, 그 가운데 뚫은 모습이 찍히는 자리 */
export function captures(plan: Plan, every: number): { spots: number[]; caught: number[] } {
  const spots = Array.from({ length: 100 / every + 1 }, (_, i) => i * every);
  return { spots, caught: spots.filter((scroll) => scroll >= RANGE.from && scroll <= RANGE.to && piercedPlates(poseAt(scroll, plan)).length > 0) };
}

const particle: Record<Plate, string> = { 덮개: "덮개를", 키보드판: "키보드판을" };

/** 위치마다 그림 아래에 적는 설명 */
export function describePose(scroll: number, plan: Plan): string {
  if (plan === "room") return "도는 데 드는 만큼 위아래를 먼저 벌려요. 뚫는 자리가 없어요.";
  const plates = piercedPlates(poseAt(scroll, plan));
  if (plates.length === 2) return "화면이 덮개와 키보드판을 모두 뚫었어요. 돌 자리가 모자라요.";
  if (plates.length === 1) return `화면이 ${particle[plates[0]]} 뚫었어요. 돌 자리가 모자라요.`;
  return scroll === RANGE.to ? "끝 모습은 멀쩡해요. 슬라이더를 왼쪽으로 밀어 보세요." : "뚫은 곳이 없어요.";
}

/** 찍는 간격마다 띠 아래에 적는 설명 */
export function describeCaptures(plan: Plan, every: number): string {
  if (!piercedSpan(plan)) return "뚫는 구간이 없어서 걸릴 것도 없어요.";
  const { spots, caught } = captures(plan, every);
  return caught.length > 0 ? `${spots.length}장 중 ${caught.length}장, ${caught.join("%, ")}%에서 걸려요.` : `${spots.length}장 중 걸린 장이 없어요. 30%와 40% 사이에서 일이 벌어져요.`;
}

/** 표로 볼 자리 */
export const TABLE_SPOTS = [27, 30, 32, 34, 36, 38, 40, 42, 44] as const;
export const degrees = (angle: number) => ((angle * 180) / Math.PI).toFixed(1);
export function tableCell(scroll: number, plan: Plan): string {
  const pose = poseAt(scroll, plan);
  return `${piercedPlates(pose).join(", ") || "없음"} (${degrees(pose.angle)}도)`;
}

/** 그림을 볼 수 없는 독자와 RSS 리더를 위한 설명 */
export const MIDDLE_FRAME_ALT =
  "노트북을 옆에서 본 그림이에요. 위에 덮개, 가운데에 화면, 아래에 키보드판이 있어요. 스크롤 27%에서 셋은 붙어 있고 44%에서는 벌어져 있어요. 처음 판에서는 그 사이에 화면이 반 바퀴 돌아요. 34.0%부터 39.4%까지는 돌 자리가 모자라 덮개나 키보드판을 뚫어요. 양 끝에서는 뚫은 곳이 없어요. 10%마다 찍으면 이 구간을 건너뛰고, 5%마다 찍으면 35%에서 한 번 걸려요. 도는 데 드는 만큼 위아래를 먼저 벌리면 뚫는 구간이 없어요.";
