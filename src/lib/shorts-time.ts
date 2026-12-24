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

/** 한 단계에 걸린 분. hasLater 면 완성 뒤에 고친 시간도 더한다 */
export function minutes(film: Film, stage: StageId, hasLater: boolean): number {
  return (film.first[stage] + (hasLater ? film.later[stage] ?? 0 : 0)) / MINUTE;
}

export function totalMinutes(film: Film, hasLater: boolean): number {
  return STAGES.reduce((sum, { id }) => sum + minutes(film, id, hasLater), 0);
}
