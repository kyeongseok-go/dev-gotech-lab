import { formatDateDot } from "@/lib/format";
import { isRestricted, type Kind, type Limit, type MapField, type Tier } from "./types";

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

export const LIMIT_NAME: Record<Limit, string> = { korea: "한국 제외", "korea-part": "일부 한국 제외", noncommercial: "비상업 조건", commercial: "상업 이용 조건" };

/** 라이선스 이름만 적힌 것을 오픈소스로 센다. 비상업·변경 금지와, 판마다 달라 말로 풀어 적은 것은 뺀다 */
const isOpenLicense = (license: string | null) => license !== null && /^[\w.+ -]+$/.test(license) && !isRestricted(license);

/** 목록과 지도에 싣는 짧은 정보. 전체 설명은 분야 페이지와 분야별 JSON 에 있다 */
export interface ToolBrief {
  id: string;
  name: string;
  aliases: string[];
  maker: string;
  kind: Kind;
  field: string;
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
    id: t.id, name: t.name, aliases: t.aliases, maker: t.maker, kind: t.kind, field: field.id, also: t.also,
    line: t.oneLine, tier: t.price.tier, date: t.latest?.date ?? null, isOpen: isOpenLicense(t.license), hasKorea: t.korea !== null,
    limits: t.terms?.limits ?? [], limitNote: t.terms?.note ?? null,
  }));

/** 공유할 때 보이는 기본 그림 */
export const SHARE_IMAGE = { url: "/images/gotechy-logo.png", alt: "GoTechy 고텍이 로고" } as const;

export const fieldHref = (field: string) => `/ai-map/${field}`;
export const toolHref = (field: string, id: string) => `/ai-map/${field}#${id}`;
export const checkedLabel = (day: string) => `${formatDateDot(day)} 확인`;
/** 확인한 날이 서로 다르면 기간으로 적는다. 하나만 새로 확인해도 모두 최신처럼 보이지 않게 */
export const checkedRange = (from: string, to: string) => (from === to ? checkedLabel(to) : `${formatDateDot(from)}~${checkedLabel(to)}`);
