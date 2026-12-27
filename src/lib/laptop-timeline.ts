/**
 * 홈 첫 장면(뜯어보는 노트북)의 시간표. 스크롤 위치 t(0~1)만으로 모든 값이 정해진다.
 * 화면 글자(story-stage)와 3D(engine)가 같은 값을 쓰므로 여기서만 고친다.
 */
export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
/** t 가 a~b 를 지나는 동안 0→1 */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const mix = (a: number, b: number, x: number) => a + (b - a) * x;

/** 분해해서 보여 주는 층. 위에서 아래 순서 */
export const LAYER_NAMES = ["화면", "키보드", "칩", "배터리", "바닥판"] as const;
export const LAYER_COUNT = LAYER_NAMES.length;

const span = (from: number, to: number) => ({ from, to });
/** 장면마다 시작과 끝 */
export const BEATS = {
  /** 뒤돌아 있던 노트북이 돌아서며 홈페이지가 뜬 화면을 보여 준다 */
  turn: span(0.015, 0.095),
  /** 덮개가 닫힌다. 화면이 가려진 이때 홈페이지를 카드뉴스로 바꾼다 */
  close: span(0.165, 0.222),
  /** 다섯 층으로 벌어진다 */
  explode: span(0.222, 0.28),
  /** 화면이 위를 보게 뒤집힌다 */
  flip: span(0.23, 0.28),
  /** 층 이름표가 보인다 */
  parts: span(0.255, 0.345),
} as const;

const FIRST = 0.355;
const WIDTH = 0.101;
/** 다섯 층을 다 본 자리. 여기서 다시 조립한다 */
export const LAYERS_END = FIRST + WIDTH * LAYER_COUNT;
const EDGE = 0.02;
export const over = (t: number, { from, to }: { from: number; to: number }) => seg(t, from, to);

/** 층을 하나씩 보는 구간에 들어온 정도 */
export const layerView = (t: number) => ease(seg(t, FIRST - 0.028, FIRST + 0.01)) * (1 - ease(seg(t, LAYERS_END - 0.01, LAYERS_END + 0.035)));
/** 지금 보는 층. 0~4 사이를 부드럽게 옮겨 간다 */
export function layerFocus(t: number): number {
  let focus = 0;
  for (let i = 1; i < LAYER_COUNT; i++) focus += ease(seg(t, FIRST + WIDTH * i - EDGE, FIRST + WIDTH * i + EDGE));
  return focus;
}
/** 층 설명이 보이는 정도와 위아래 자리(1 = 아직 아래, -1 = 위로 나감) */
export function panelAt(t: number, i: number) {
  const start = FIRST + WIDTH * i;
  const enter = ease(seg(t, start + 0.004, start + 0.024));
  const leave = ease(seg(t, start + WIDTH - 0.026, start + WIDTH - 0.006));
  return { opacity: enter * (1 - leave), shift: 1 - enter - leave };
}
/** 지금 층 번호. 층을 보는 구간이 아니면 -1 */
export const layerAt = (t: number) => (t > FIRST - 0.018 && t < LAYERS_END ? clamp(Math.floor((t - FIRST) / WIDTH), 0, LAYER_COUNT - 1) : -1);
/** 그 층의 설명이 가장 잘 보이는 스크롤 위치 */
export const layerStop = (i: number) => FIRST + WIDTH * (i + 0.5);

/** 제목, "뜯어보면", 마지막 인사가 보이는 구간 */
export const COPY_SPANS = { hero: span(-1, 0.07), turn: span(0.085, 0.225), end: span(0.955, 2) } as const;
export function copyAt(t: number, name: keyof typeof COPY_SPANS) {
  const { from, to } = COPY_SPANS[name];
  const enter = seg(t, from, from + 0.022);
  const leave = seg(t, to - 0.02, to);
  return { opacity: enter * (1 - leave), shift: 1 - enter - leave };
}

/** 노트북의 자세. 모두 0~1 */
export function poseAt(t: number) {
  const together = ease(seg(t, LAYERS_END, LAYERS_END + 0.05));
  const close = ease(over(t, BEATS.close));
  const reopen = ease(seg(t, LAYERS_END + 0.05, 1));
  return {
    turn: ease(over(t, BEATS.turn)),
    close,
    /** 덮개가 열린 정도 */
    lid: 1 - close + reopen,
    explode: ease(over(t, BEATS.explode)) * (1 - together),
    flip: t > LAYERS_END + 0.001 ? 0 : ease(over(t, BEATS.flip)),
    reopen,
    back: ease(seg(t, LAYERS_END + 0.02, 1)),
    /** 화면을 정면으로 들여다보는 정도. 홈페이지가 읽히게 잠시 머문다 */
    look: ease(seg(t, 0.05, 0.1)) * (1 - ease(seg(t, 0.15, 0.2))),
    view: layerView(t),
    out: ease(seg(t, LAYERS_END - 0.01, LAYERS_END + 0.035)),
    focus: layerFocus(t),
    /** 화면에 홈페이지를 띄울지, 카드뉴스를 띄울지. 덮개가 닫힌 사이에만 바뀐다 */
    showsHome: t < BEATS.close.to || t > LAYERS_END + 0.05,
  };
}
export type Pose = ReturnType<typeof poseAt>;

type Paint = readonly [from: string, to: string, amount: number];
const layerInk = ["--lap-chalk", "--lap-ink", "--lap-chalk", "--lap-chalk", "--lap-ink"] as const;
/** 바탕색: 사이트 바탕 → 주황(벌어짐) → 층마다 다른 색 → 사이트 바탕. 이름은 CSS 변수라 테마를 따라간다 */
export function paintAt(t: number): { paint: Paint; ink: string; paper: string } {
  const { view, focus, out } = poseAt(t);
  const warm = ease(over(t, BEATS.explode));
  if (out > 0) return { paint: ["--lap-4", "--do-page", out], ...inkOf(out > 0.5 ? null : 4) };
  if (view === 0) return { paint: ["--do-page", "--lap-hot", warm], ...inkOf(warm < 0.45 ? null : "hot") };
  if (view < 1) return { paint: ["--lap-hot", "--lap-0", view], ...inkOf(view < 0.5 ? "hot" : 0) };
  const i = Math.min(LAYER_COUNT - 2, Math.floor(focus));
  return { paint: [`--lap-${i}`, `--lap-${i + 1}`, ease(clamp(focus - i))], ...inkOf(Math.round(focus)) };
}
function inkOf(layer: number | "hot" | null) {
  if (layer === null) return { ink: "--do-on-surface", paper: "--do-page" };
  const ink = layer === "hot" ? "--lap-ink" : layerInk[layer];
  return { ink, paper: ink === "--lap-ink" ? "--lap-chalk" : "--lap-ink" };
}
