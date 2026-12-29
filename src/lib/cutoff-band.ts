/**
 * "AI 알고 쓰기" 다섯째 글의 도판(CutoffBandLab) 자료와 계산.
 * 2026년 열두 달의 띠 위에서 모델의 학습 마감과 질문이 묻는 달을 견줘, 그 달의 일에 무엇으로 닿는지를 네 가지로 가른다.
 * 날짜는 회사의 공식 페이지에서 CHECKED 날에 직접 확인한 것만 싣는다. 모델을 불러 본 결과가 아니고 AI의 답은 다루지 않는다.
 */

/** 아래 표의 날짜를 공식 페이지에서 확인한 날. 그림의 "오늘"도 이 날에 멈춰 있다 */
export const CHECKED = "2026-12-29";
export const YEAR = 2026;
export const MONTHS: readonly number[] = Array.from({ length: 12 }, (_, i) => i + 1);
const [, CHECKED_MONTH, CHECKED_DAY] = CHECKED.split("-").map(Number);
export const TODAY_LABEL = `오늘(${CHECKED_MONTH}월 ${CHECKED_DAY}일)`;

export interface CutoffSource {
  id: "anthropic" | "openai" | "google";
  company: string;
  /** 날짜가 적힌 공식 페이지의 이름 */
  page: string;
  /** 그 페이지에서 날짜에 붙은 이름 */
  field: string;
  href: string;
}

export const SOURCES: readonly CutoffSource[] = [
  { id: "anthropic", company: "Anthropic", page: "개발자 문서의 모델 표", field: "Reliable knowledge cutoff", href: "https://platform.claude.com/docs/en/about-claude/models/overview" },
  { id: "openai", company: "OpenAI", page: "개발자 문서의 모델 표", field: "Knowledge cutoff", href: "https://developers.openai.com/api/docs/models" },
  { id: "google", company: "Google DeepMind", page: "모델 카드", field: "knowledge cutoff", href: "https://deepmind.google/models/model-cards/" },
];

export interface CutoffModel {
  id: string;
  source: CutoffSource["id"];
  name: string;
  /** 마감이 든 달(1~12). 모두 YEAR 년이다 */
  month: number;
  /** 공식 페이지에 적힌 글자 그대로 */
  original: string;
  /** 날이 적혀 있으면 날까지 */
  day?: number;
}

/** 공식 페이지에 적힌 순서대로. 날짜는 CHECKED 날의 것이다 */
export const MODELS: readonly CutoffModel[] = [
  { id: "claude-fable-5-2", source: "anthropic", name: "Claude Fable 5.2", month: 6, original: "Jun 2026" },
  { id: "claude-opus-5-6", source: "anthropic", name: "Claude Opus 5.6", month: 10, original: "Oct 2026" },
  { id: "claude-sonnet-5-6", source: "anthropic", name: "Claude Sonnet 5.6", month: 10, original: "Oct 2026" },
  { id: "claude-haiku-5-5", source: "anthropic", name: "Claude Haiku 5.5", month: 6, original: "Jun 2026" },
  { id: "gpt-6-3-astra", source: "openai", name: "GPT-6.3 Astra", month: 5, day: 18, original: "May 18, 2026" },
  { id: "gpt-6-2-sol", source: "openai", name: "GPT-6.2 Sol", month: 6, day: 1, original: "Jun 1, 2026" },
  { id: "gpt-6-1-terra", source: "openai", name: "GPT-6.1 Terra", month: 6, day: 1, original: "Jun 1, 2026" },
  { id: "gpt-6-luna", source: "openai", name: "GPT-6 Luna", month: 5, day: 18, original: "May 18, 2026" },
  { id: "gemini-4-carbon", source: "google", name: "Gemini 4 Carbon", month: 3, original: "March 2026" },
  { id: "gemini-4-neon", source: "google", name: "Gemini 4 Neon", month: 3, original: "March 2026" },
  { id: "gemini-4-hydrogen", source: "google", name: "Gemini 4 Hydrogen", month: 3, original: "March 2026" },
  { id: "gemini-helium", source: "google", name: "Gemini Helium", month: 3, original: "March 2026" },
];

/** 그림에서 고르는 넷. 회사마다 하나 이상, 마감이 이른 것부터 */
export const PICK_IDS = ["gemini-4-carbon", "gpt-6-3-astra", "claude-fable-5-2", "claude-opus-5-6"] as const;
export type PickId = (typeof PICK_IDS)[number];

export function modelOf(id: string): CutoffModel {
  const found = MODELS.find((one) => one.id === id);
  if (!found) throw new Error(`표에 없는 모델입니다: ${id}`);
  return found;
}
export const sourceOf = ({ source }: CutoffModel): CutoffSource => SOURCES.find(({ id }) => id === source)!;
export const PICKS: readonly CutoffModel[] = PICK_IDS.map(modelOf);

export const monthLabel = (month: number): string => `${YEAR}년 ${month}월`;
export const cutoffLabel = ({ month, day }: CutoffModel): string => (day ? `${monthLabel(month)} ${day}일` : monthLabel(month));

export const FIRST = { model: PICK_IDS[0] as PickId, month: 12, search: false } as const;

/** 띠 밖으로 나가지 않게 한 달씩 옮긴다 */
export const stepMonth = (month: number, delta: number): number => Math.min(12, Math.max(1, month + delta));

/** inside = 마감 달보다 앞, edge = 마감이 든 달, outside = 마감 뒤 */
export type Zone = "inside" | "edge" | "outside";
export const zoneOf = (cutoffMonth: number, month: number): Zone => (month < cutoffMonth ? "inside" : month === cutoffMonth ? "edge" : "outside");

export type Kind = "inside" | "edge" | "outside-alone" | "outside-search";
export function kindOf(zone: Zone, search: boolean): Kind {
  if (zone !== "outside") return zone;
  return search ? "outside-search" : "outside-alone";
}

export const HEADLINES: Readonly<Record<Kind, string>> = {
  inside: "배운 글 안쪽",
  edge: "마감이 걸친 달",
  "outside-alone": "마감 뒤, 검색 없음",
  "outside-search": "마감 뒤, 검색 붙임",
};

/** 그 달의 일에 닿는 길 */
export const REACH: Readonly<Record<Kind, string>> = {
  inside: "모델이 배운 글",
  edge: "모델이 배운 글. 이 달 가운데 어디까지인지는 회사마다 달라요",
  "outside-alone": "없어요. 모델 혼자서는 닿지 못해요",
  "outside-search": "검색으로 읽어 온 글",
};

export interface Cell {
  month: number;
  zone: Zone;
  /** 검색을 붙여서 닿게 된 마감 뒤의 달 */
  bridged: boolean;
}

export function cellsOf(id: string, search: boolean): Cell[] {
  const { month: cutoff } = modelOf(id);
  return MONTHS.map((month) => {
    const zone = zoneOf(cutoff, month);
    return { month, zone, bridged: search && zone === "outside" };
  });
}

const SEARCH_ALSO = " 검색을 붙여 두면 앱이 필요하다고 볼 때 웹을 읽기도 해요.";

/** 지금 고른 것을 말로 풀어 준다. "들어 있을 수 있다", "답할 수 있다"까지만 말하고 맞게 답한다고 하지 않는다 */
export function explain(id: string, month: number, search: boolean): string {
  const model = modelOf(id);
  const head = `${model.name}의 학습 마감은 ${cutoffLabel(model)}이에요.`;
  const when = monthLabel(month);
  const kind = kindOf(zoneOf(model.month, month), search);
  if (kind === "inside") return `${head} ${when}은 그 앞이라, 이때의 일은 모델이 배운 글에 들어 있을 수 있어요. 들어 있다고 늘 맞게 답한다는 뜻은 아니에요.${search ? SEARCH_ALSO : ""}`;
  if (kind === "edge") return `${head} ${when}은 마감이 든 달이에요. 이 달 가운데 어디까지가 배운 글에 들어 있는지는 회사가 적은 방식마다 달라요.${search ? SEARCH_ALSO : ""}`;
  if (kind === "outside-alone") return `${head} ${when}은 마감 뒤라, 이때의 일은 모델이 배운 글의 범위 밖이에요. 검색을 붙이지 않으면 모델 혼자서는 닿지 못해요.`;
  return `${head} ${when}은 마감 뒤예요. 검색을 붙이면 앱이 그때 웹에서 읽어 온 글을 바탕으로 답할 수 있어요. 읽어 온 글이 낡았거나 틀릴 수 있어서, 출처를 열어 확인하는 일이 남아요.`;
}

export const LAB_NOTE = `날짜는 ${YEAR}년 ${CHECKED_MONTH}월 ${CHECKED_DAY}일에 회사의 공식 페이지에서 확인한 것이에요. 개발자용 모델 표와 모델 카드에 적힌 날짜이고, 앱에서 답하는 모델이 무엇인지는 앱과 요금제마다 달라요. 그림은 달 단위로 어림한 것이고 모델을 불러 본 결과가 아니에요. AI의 답은 이 그림에 없어요. 그림의 오늘은 ${YEAR}년 ${CHECKED_MONTH}월 ${CHECKED_DAY}일에 멈춰 있어요.`;

export const TABLE_COLUMNS: readonly string[] = ["모델", "학습 마감", "원문 표기", "적힌 곳"];

/** 도판을 그리지 못하는 곳(RSS 리더, 스크립트가 꺼진 화면)과 본문에 싣는 표: 확인한 모델 열두 개 */
export function tableRows(): string[][] {
  return MODELS.map((model) => {
    const { company, page } = sourceOf(model);
    return [model.name, cutoffLabel(model), model.original, `${company} ${page}`];
  });
}

/** 누르지 못하는 곳에 싣는 네 가지 경우 */
export function outcomeLines(): string[] {
  const { id, month } = modelOf("gpt-6-3-astra");
  return [explain(id, month - 2, false), explain(id, month, false), explain(id, 12, false), explain(id, 12, true)];
}
