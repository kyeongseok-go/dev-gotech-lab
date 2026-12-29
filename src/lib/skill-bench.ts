/**
 * 스킬 셋을 깔아 써 본 글의 실험 값. 2026-12-28 새벽에 이 맥에서 돌린 기록에서 옮겼다.
 * 비용·시간·턴은 실행 출력 마지막 줄(total_cost_usd, duration_ms, num_turns), 글꼴 수와 글자 크기는 1440px 화면에서 계산된 값이다.
 * 비용은 구독 로그인에서 찍힌 정가 기준 추정이고 청구된 돈이 아니다.
 */
export type TaskId = "bakery" | "budget";
export type CondId = "none" | "gemini" | "uupm";
export type ShotKind = "desk" | "phone";

export interface BenchTask { id: TaskId; name: string; order: string }
export interface BenchCond { id: CondId; name: string }
export interface BenchRun {
  id: string;
  task: TaskId;
  cond: CondId;
  round: 1 | 2;
  costUsd: number;
  seconds: number;
  turns: number;
  /** 글자가 든 요소에서 실제로 그려진 첫 글꼴의 가짓수 */
  fonts: number;
  /** 화면에서 가장 큰 글자. 빵집에서는 맨 위 제목(h1)이다 */
  biggestPx: number;
  /** 모델이 실제로 부른 스킬. 없으면 null */
  called: string | null;
  /** 캡처에 보이는 것. 대체 글과 설명에 함께 쓴다 */
  look: string;
}

const ORDER_TAIL = "외부 이미지나 CDN 없이 파일 하나로 끝나게 해 줘.";
export const TASKS: readonly BenchTask[] = [
  { id: "bakery", name: "빵집 소개 페이지", order: `동네 빵집 '밀밭'의 한 쪽짜리 소개 웹페이지를 index.html 하나로 만들어 줘. 메뉴 다섯 가지와 가격, 여는 시간, 찾아오는 길이 들어가야 해. ${ORDER_TAIL}` },
  { id: "budget", name: "가계부 첫 화면", order: `혼자 쓰는 가계부 앱의 첫 화면을 index.html 하나로 만들어 줘. 이번 달 쓴 돈, 남은 예산, 최근 지출 다섯 건이 보여야 해. ${ORDER_TAIL}` },
];
export const CONDS: readonly BenchCond[] = [
  { id: "none", name: "스킬 없음" },
  { id: "gemini", name: "gemini-frontend-design" },
  { id: "uupm", name: "UI UX Pro Max" },
];

export const RUNS: readonly BenchRun[] = [
  { id: "a1-none-1", task: "bakery", cond: "none", round: 1, costUsd: 0.0934, seconds: 22.1, turns: 3, fonts: 1, biggestPx: 48, called: null, look: "크림색 바탕 가운데에 밀 이삭 그림과 가게 이름이 있고, 그 아래 흰 카드에 메뉴 다섯 줄이 있어요." },
  { id: "a1-none-2", task: "bakery", cond: "none", round: 2, costUsd: 0.0939, seconds: 23.7, turns: 3, fonts: 1, biggestPx: 44.8, called: null, look: "1회차와 색도 짜임도 거의 같아요. 크림색 바탕, 가운데 가게 이름, 그 아래 메뉴 카드예요." },
  { id: "a1-gemini-1", task: "bakery", cond: "gemini", round: 1, costUsd: 0.1602, seconds: 39.2, turns: 6, fonts: 1, biggestPx: 120, called: "gemini-frontend-design", look: "파란 바탕이 첫 화면을 다 채우고, '아침마다 갓 구운 빵'이라는 큰 제목 아래로 노란 밀밭이 깔려 있어요." },
  { id: "a1-gemini-2", task: "bakery", cond: "gemini", round: 2, costUsd: 0.2122, seconds: 59.9, turns: 6, fonts: 1, biggestPx: 192, called: "gemini-frontend-design", look: "파란 바탕과 노란 밀 그림은 1회차와 같고, 제목이 '밀밭' 두 글자로 바뀌며 더 커졌어요." },
  { id: "a1-uupm-1", task: "bakery", cond: "uupm", round: 1, costUsd: 0.1919, seconds: 45.2, turns: 13, fonts: 2, biggestPx: 72, called: "ui-ux-pro-max", look: "연노란 바탕에 가게 이름이 명조 글꼴로 적혀 있고, 갈색 단추 셋과 메뉴 카드가 이어져요. 짜임은 스킬 없음과 같아요." },
  { id: "a1-uupm-2", task: "bakery", cond: "uupm", round: 2, costUsd: 0.165, seconds: 35.4, turns: 8, fonts: 2, biggestPx: 72, called: "ui-ux-pro-max", look: "명조 제목과 갈색은 1회차와 같고, 바탕이 크림색에 가까워지고 단추가 테두리만 있는 모양으로 바뀌었어요." },
  { id: "a2-none-1", task: "budget", cond: "none", round: 1, costUsd: 0.1363, seconds: 35.7, turns: 7, fonts: 1, biggestPx: 40, called: "dataviz", look: "밝은 바탕 가운데 좁은 카드에 쓴 돈과 파란 막대, 최근 지출 다섯 줄이 있어요. 스킬을 넣지 않았는데 모델이 Claude Code에 처음부터 든 dataviz 스킬을 불렀어요." },
  { id: "a2-gemini-1", task: "budget", cond: "gemini", round: 1, costUsd: 0.1476, seconds: 35.6, turns: 6, fonts: 1, biggestPx: 104, called: "gemini-frontend-design", look: "위쪽 파란 띠에 쓴 돈이 아주 큰 숫자로 적혀 있고, 아래 밝은 바탕에 최근 지출이 줄지어 있어요." },
  { id: "a2-uupm-1", task: "budget", cond: "uupm", round: 1, costUsd: 0.1528, seconds: 31.3, turns: 7, fonts: 1, biggestPx: 36, called: "ui-ux-pro-max", look: "밝은 회색 바탕 가운데에 흰 카드 셋이 쌓여 있고, 남은 예산에 파란 막대가 있어요. 검색이 권한 어두운 바탕과 손글씨 글꼴은 쓰이지 않았어요." },
];

const SHOT_DIR = "/images/blog/trending-agent-skills-hands-on";
const SHOT_SIZE: Record<ShotKind, { width: number; height: number; screen: string }> = {
  desk: { width: 960, height: 600, screen: "1440px 화면" },
  phone: { width: 390, height: 844, screen: "390px 휴대폰 화면" },
};
const named = <T extends { id: string; name: string }>(list: readonly T[], id: string) => list.find((item) => item.id === id)!.name;

export function runsOf(task: TaskId, cond: CondId): readonly BenchRun[] {
  return RUNS.filter((run) => run.task === task && run.cond === cond);
}

/** 그 회차가 없는 과제(가계부는 한 번씩만 돌렸다)에서는 1회차를 돌려준다 */
export function runOf(task: TaskId, cond: CondId, round: number): BenchRun {
  const runs = runsOf(task, cond);
  return runs.find((run) => run.round === round) ?? runs[0];
}

export function shotOf(run: BenchRun, kind: ShotKind) {
  const { width, height, screen } = SHOT_SIZE[kind];
  return { src: `${SHOT_DIR}/${run.id}-${kind}.webp`, width, height, alt: `${named(TASKS, run.task)}, ${named(CONDS, run.cond)} ${run.round}회차의 ${screen} 첫 화면. ${run.look}` };
}

/**
 * 스킬 없는 실행의 평균. 스킬을 하나라도 부른 실행이 섞여 있으면 기준으로 쓰지 않는다
 * (가계부의 "스킬 없음"은 내장 dataviz 스킬을 불렀다).
 */
export function baselineOf(task: TaskId): { costUsd: number; seconds: number } | null {
  const runs = runsOf(task, "none");
  if (runs.length === 0 || runs.some(({ called }) => called !== null)) return null;
  const mean = (key: "costUsd" | "seconds") => runs.reduce((sum, run) => sum + run[key], 0) / runs.length;
  return { costUsd: mean("costUsd"), seconds: mean("seconds") };
}

/** 조건마다 빵집 첫 화면 두 번을 위아래로 붙인 그림. 스크립트 없이도 보이게 본문에 그대로 넣는다 */
export const SHEETS: Record<CondId, { src: string; width: number; height: number; alt: string }> = {
  none: { src: `${SHOT_DIR}/bakery-none.webp`, width: 1200, height: 1612, alt: "스킬 없이 만든 빵집 페이지의 1440px 첫 화면 두 번. 두 번 모두 크림색 바탕 가운데에 밀 이삭 그림과 가게 이름 '밀밭'이 있고, 그 아래 흰 카드에 메뉴가 있다" },
  gemini: { src: `${SHOT_DIR}/bakery-gemini.webp`, width: 1200, height: 1612, alt: "gemini-frontend-design 스킬을 넣고 만든 빵집 페이지의 첫 화면 두 번. 두 번 모두 파란 바탕이 화면을 채우고 아래에 노란 밀밭이 있다. 1회차 제목은 '아침마다 갓 구운 빵', 2회차 제목은 '밀밭' 두 글자다" },
  uupm: { src: `${SHOT_DIR}/bakery-uupm.webp`, width: 1200, height: 1612, alt: "UI UX Pro Max 스킬을 넣고 만든 빵집 페이지의 첫 화면 두 번. 두 번 모두 가게 이름이 명조 글꼴이고 갈색 단추 셋이 있다. 1회차는 연노란 바탕, 2회차는 크림색 바탕이다" },
};

export const costText = ({ costUsd }: BenchRun) => `$${costUsd.toFixed(3)}`;
export const secondsText = ({ seconds }: BenchRun) => `${Math.round(seconds)}초`;

export function ratioText(run: BenchRun, key: "costUsd" | "seconds"): string {
  const base = baselineOf(run.task);
  return base ? `스킬 없음 평균의 ${(run[key] / base[key]).toFixed(1)}배` : "견줄 기준선이 없어요";
}

export const BENCH_COLUMNS = ["과제", "조건", "회차", "비용(정가 추정)", "시간", "턴", "글꼴", "가장 큰 글자", "부른 스킬"] as const;

export function benchRow(run: BenchRun): string[] {
  return [named(TASKS, run.task), named(CONDS, run.cond), `${run.round}회차`, costText(run), secondsText(run), `${run.turns}번`, `${run.fonts}종`, `${run.biggestPx}px`, run.called ?? "없음"];
}

export const BENCH_NOTE = "빵집은 조건마다 두 번, 가계부는 한 번씩만 돌렸어요. 모델은 claude-sonnet-5-6 하나이고, 비용은 구독 로그인에서 찍힌 정가 기준 추정이라 청구된 돈이 아니에요. 한두 번의 결과라 평균과 배수는 이번에 이랬다는 뜻으로만 읽어 주세요.";
