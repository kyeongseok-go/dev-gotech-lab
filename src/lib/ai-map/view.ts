import { formatDateDot } from "@/lib/format";
import type { Kind, MapField, Tier } from "./types";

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
}

export const briefsOf = (field: MapField): ToolBrief[] =>
  field.tools.map((t) => ({
    id: t.id, name: t.name, maker: t.maker, kind: t.kind, field: field.id, fieldName: field.name, also: t.also,
    line: t.oneLine, tier: t.price.tier, date: t.latest?.date ?? null, isOpen: t.license !== null, hasKorea: t.korea !== null,
  }));

export const fieldHref = (field: string) => `/ai-map/${field}`;
export const toolHref = (field: string, id: string) => `/ai-map/${field}#${id}`;
export const checkedLabel = (day: string) => `${formatDateDot(day)} 확인`;
