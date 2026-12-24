import { squash } from "./query";

/** 별이 몰린 달. widened: 두 자료가 겹치기만 해서 둘을 모두 덮게 넓힌 구간(scripts/ai-map-trends/burst.mjs) */
export interface Burst {
  from: string;
  to: string;
  check: "match" | "widened";
}

export interface TrendItem {
  id: string;
  name: string;
  what: string;
  /** 지도의 도구면 분야 페이지, 아니면 저장소 */
  href: string;
  /** 지도에 자리가 없는 저장소 */
  isOutside: boolean;
  /** 이름만 보고 헷갈리지 않게 붙이는 말 */
  notice: string | null;
  /** 지도 밖 저장소의 다른 이름. 지도의 도구는 지도 자료의 별명으로 찾는다 */
  aliases: string[];
  /** 공개한 달(YYYY-MM) */
  opened: string;
  burst: Burst | null;
  /** 최근 30일 속도가 가장 빨랐던 30일의 몇 퍼센트인가. 나온 지 30일이 안 됐으면 null */
  pace: number | null;
  /** 달마다 는 별. 이 저장소에서 가장 많이 는 달이 100 */
  heights: number[];
  countNote: string | null;
}

export interface Trends {
  groups: { id: string; name: string; items: TrendItem[] }[];
  /** 모든 항목이 함께 쓰는 달 축(YYYY-MM) */
  months: string[];
  fetchedOn: string;
  /** 견준 자료의 마지막 날 */
  eventsUntil: string;
}

const yearOf = (month: string) => month.slice(0, 4);
const monthOf = (month: string) => Number(month.slice(5, 7));

/** "2026년 3~4월에 가장 빠르게 늘었어요" */
export function spanText(burst: Burst | null): string {
  if (!burst) return "빠르게 는 달은 확인하지 못했어요";
  const { from, to, check } = burst;
  const end = yearOf(from) === yearOf(to) ? `~${monthOf(to)}월` : `월~${yearOf(to)}년 ${monthOf(to)}월`;
  const span = `${yearOf(from)}년 ${monthOf(from)}${from === to ? "월" : end}`;
  return `${span}${check === "widened" ? " 사이에" : "에"} 가장 빠르게 늘었어요`;
}

/** 지금 상태. 식었다거나 뜨겁다고 말하지 않고 숫자로만 적는다 */
export function paceText(pace: number | null): string {
  if (pace === null) return "나온 지 30일이 안 됐어요";
  return pace >= 100 ? "최근 30일이 가장 빨라요" : `최근 30일 속도는 가장 빨랐던 때의 ${pace}%예요`;
}

export const matchTrend = (item: Pick<TrendItem, "name" | "aliases">, q: string) =>
  squash(q) !== "" && [item.name, ...item.aliases].some((name) => squash(name).includes(squash(q)));

/** 한 달의 너비와 막대 높이(그림 좌표). 칸 너비에 맞춰 가로로만 늘어난다 */
export const CHART = { step: 10, bar: 24, height: 29 } as const;

/** 한 줄의 그림: 달마다 막대, 유행한 달은 따로 모으고 밑줄을 긋는다 */
export function chartPaths({ heights, burst, opened }: Pick<TrendItem, "heights" | "burst" | "opened">, months: readonly string[]) {
  const { step, bar } = CHART;
  const draw = (isHot: boolean) =>
    months.map((month, i) => {
      const isInBurst = burst !== null && month >= burst.from && month <= burst.to;
      const height = Math.round((heights[i] * bar) / 10) / 10;
      return height > 0 && isInBurst === isHot ? `M${i * step + 1} ${bar}v-${height}h${step - 2}v${height}z` : "";
    }).join("");
  const at = (month: string) => Math.max(0, months.indexOf(month)) * step;
  return {
    bars: draw(false),
    hot: draw(true) + (burst ? `M${at(burst.from) + 1} ${bar + 2.5}H${at(burst.to) + step - 1}v2.5H${at(burst.from) + 1}z` : ""),
    /** 공개한 달부터 지금까지 */
    life: `M${at(opened)} ${bar}H${months.length * step}`,
  };
}
