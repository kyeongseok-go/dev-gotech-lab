/** 쇼츠 두 편을 만든 기록. 단위는 초이고, 파일 시각으로 되짚은 어림값이다 */

export const STAGES = [
  { id: "plan", label: "구상과 준비" },
  { id: "code", label: "코드와 확인" },
  { id: "render", label: "전체 렌더" },
  { id: "check", label: "고치기와 점검" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

export interface Film {
  name: string;
  /** 렌더 칸을 채우는 그 편의 장면 띠 */
  strip: string;
  /** 첫 완성본까지 */
  first: Record<StageId, number>;
  /** 완성 뒤 요청을 받아 고친 시간. 요청이 없었으면 비운다 */
  later: Partial<Record<StageId, number>>;
}

const DIR = "/images/blog/cinetic-vs-hyperframes";
const MINUTE = 60;

export const FILMS: readonly [Film, Film] = [
  {
    name: "Cinetic",
    strip: `${DIR}/cinetic-film.webp`,
    // 전체 렌더 2번(1194초, 1300초)
    first: { plan: 8 * MINUTE, code: 15 * MINUTE, render: 1194 + 1300, check: (2 + 5) * MINUTE },
    later: {},
  },
  {
    name: "HyperFrames",
    strip: `${DIR}/hyperframes-film.webp`,
    // 전체 렌더 3번 합쳐 8분 25초, 완성 뒤 2번(1분 39초, 2분)
    first: { plan: 9 * MINUTE, code: 22 * MINUTE, render: 8 * MINUTE + 25, check: 15 * MINUTE },
    later: { check: 15 * MINUTE, render: 99 + 120 },
  },
];

/** 화면과 RSS 가 함께 쓰는 설명. 숫자만 떼어 읽지 않게 늘 표 곁에 둔다 */
export const TIME_SUMMARY = {
  first: "Cinetic 편은 전체 렌더를 2번, HyperFrames 편은 3번 한 뒤에 첫 완성본이 나왔어요.",
  later: "완성 뒤에 두 번 더 고친 것은 HyperFrames 편뿐이에요. Cinetic 편에는 추가 요청이 없었어요.",
} as const;
export const TIME_CAVEAT =
  "파일이 저장된 시각으로 되짚은 어림값이고, 쉬거나 다른 렌더를 기다린 시간은 뺐어요. 작업자와 컴퓨터 부하, 렌더 설정이 서로 달라서 도구의 빠르기를 잰 시험은 아니에요.";

export const inMinutes = (value: number) => `${Math.round(value)}분`;

/** 한 단계에 걸린 분. hasLater 면 완성 뒤에 고친 시간도 더한다 */
export function minutes(film: Film, stage: StageId, hasLater: boolean): number {
  return (film.first[stage] + (hasLater ? film.later[stage] ?? 0 : 0)) / MINUTE;
}

export function totalMinutes(film: Film, hasLater: boolean): number {
  return STAGES.reduce((sum, { id }) => sum + minutes(film, id, hasLater), 0);
}
