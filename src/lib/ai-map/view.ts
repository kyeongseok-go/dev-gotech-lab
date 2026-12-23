import { formatDateDot } from "@/lib/format";
import type { Kind, MapField, Tier, Tool } from "./types";

export const KIND_NAME: Record<Kind, string> = {
  app: "앱", agent: "에이전트", model: "모델", api: "API", opensource: "오픈소스", framework: "프레임워크", skill: "스킬", benchmark: "벤치마크", concept: "규격·개념",
};
export const TIER_NAME: Record<Tier, string> = {
  free: "무료", freemium: "무료로 시작", paid: "유료", usage: "쓴 만큼", open: "무료 공개", unknown: "가격 확인 못 함",
};

/** 지도의 기호. 아홉 종류를 네 묶음으로만 나누고 정확한 종류는 글자로 적는다 */
export const MARK_NAMES = ["앱·에이전트", "모델·API", "오픈소스·프레임워크", "방법·평가"] as const;
const MARK_OF: Record<Kind, number> = { app: 0, agent: 0, model: 1, api: 1, opensource: 2, framework: 2, skill: 3, benchmark: 3, concept: 3 };
export const markOf = (kind: Kind) => MARK_OF[kind];

export const LIMIT_NAME = { noncommercial: "비상업 조건", commercial: "상업 이용 조건", korea: "한국 제외" } as const;
export type Limit = keyof typeof LIMIT_NAME;

const isRestricted = (license: string | null) => /-(NC|ND)\b/.test(license ?? "");
/** 비상업·변경 금지 라이선스는 공개돼 있어도 오픈소스로 세지 않는다 */
const isOpenLicense = (license: string | null) => license !== null && !isRestricted(license);

/** 자료에 적힌 문장에서 사용 조건을 찾는다. 조건만 따로 적는 칸이 자료에 없어서 정해진 낱말로 고른다 */
export function limitsOf({ license, avoidWhen, price, korea }: Tool): { limits: Limit[]; limitNote: string | null } {
  const texts = [avoidWhen, price.note, korea ?? ""];
  const noncommercial = isRestricted(license) || texts.some((t) => t.includes("비상업"));
  const commercial = !noncommercial && texts.some((t) => t.includes("상업"));
  const isKoreaOut = texts.some((t) => /한국을 제외|제외 지역에 한국/.test(t));
  const limits: Limit[] = [...(isKoreaOut ? (["korea"] as const) : []), ...(noncommercial ? (["noncommercial"] as const) : []), ...(commercial ? (["commercial"] as const) : [])];
  const note = texts.find((t) => /상업|한국을 제외|제외 지역에 한국/.test(t));
  return { limits, limitNote: limits.length > 0 ? (note ?? license) : null };
}

/** 목록과 지도에 싣는 짧은 정보. 전체 설명은 분야 페이지와 분야별 JSON 에 있다 */
export interface ToolBrief {
  id: string;
  name: string;
  maker: string;
  kind: Kind;
  field: string;
  /** 분야 이름. 검색에 쓴다 */
  fieldName: string;
  also: string[];
  line: string;
  tier: Tier;
  /** 최근 변화 날짜 */
  date: string | null;
  isOpen: boolean;
  hasKorea: boolean;
  /** 고르기 전에 알아야 할 사용 조건. 없으면 빈 목록 */
  limits: Limit[];
  /** 그 조건이 적힌 문장 */
  limitNote: string | null;
}

export const briefsOf = (field: MapField): ToolBrief[] =>
  field.tools.map((t) => ({
    id: t.id, name: t.name, maker: t.maker, kind: t.kind, field: field.id, fieldName: field.name, also: t.also,
    line: t.oneLine, tier: t.price.tier, date: t.latest?.date ?? null, isOpen: isOpenLicense(t.license), hasKorea: t.korea !== null,
    ...limitsOf(t),
  }));

/** 공유할 때 보이는 기본 그림 */
export const SHARE_IMAGE = "/images/gotechy-logo.png";

export const fieldHref = (field: string) => `/ai-map/${field}`;
export const toolHref = (field: string, id: string) => `/ai-map/${field}#${id}`;
export const checkedLabel = (day: string) => `${formatDateDot(day)} 확인`;
