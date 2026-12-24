export const KINDS = ["app", "agent", "model", "api", "opensource", "framework", "skill", "benchmark", "concept"] as const;
export type Kind = (typeof KINDS)[number];
export const TIERS = ["free", "freemium", "paid", "usage", "open", "unknown"] as const;
export type Tier = (typeof TIERS)[number];

/** 고르기 전에 알아야 할 사용 조건의 종류. korea 는 도구 전체를, korea-part 는 묶어 적은 모델 가운데 일부만 한국에서 못 쓸 때 */
export const LIMITS = ["korea", "korea-part", "noncommercial", "commercial"] as const;
export type Limit = (typeof LIMITS)[number];

/** 비상업(NC)이나 변경 금지(ND) 라이선스 */
export const isRestricted = (license: string) => /-(NC|ND)\b/.test(license);

export interface Source {
  title: string;
  url: string;
}

export interface Tool {
  id: string;
  name: string;
  /** 사람들이 부르는 다른 이름. 찾기에만 쓴다 */
  aliases: string[];
  maker: string;
  kind: Kind;
  oneLine: string;
  useWhen: string;
  avoidWhen: string;
  price: { tier: Tier; note: string };
  license: string | null;
  /** 사용 조건. 없으면 null */
  terms: { limits: Limit[]; note: string } | null;
  released: string | null;
  latest: { label: string; date: string | null } | null;
  korea: string | null;
  /** 함께 걸리는 다른 분야. 자료가 있는 분야만 남긴다 */
  also: string[];
  links: { site: string | null; docs: string | null; repo: string | null };
  sources: Source[];
  /** 만든 쪽 주장 */
  claim: string | null;
  verifiedAt: string;
  /** 벤치마크만: 무엇을 재고 무엇은 못 재나 */
  measures: string | null;
  misses: string | null;
  snapshot: { date: string; url: string; top: { name: string; score: string; unit: string | null }[] } | null;
}

export interface Pick {
  situation: string;
  pick: string;
  why: string;
  alternative: string | null;
  source: string;
}

export interface FieldData {
  id: string;
  summary: string;
  picks: Pick[];
  tools: Tool[];
}

export interface MapField extends FieldData {
  name: string;
  intent: string;
}

export interface AiMap {
  /** fields.ts 의 순서 */
  fields: MapField[];
  /** 자료에서 가장 이른 확인 날짜. 화면에는 가장 늦은 날과 함께 기간으로 적는다 */
  checkedFrom: string;
  /** 자료에서 가장 늦은 확인 날짜. "최근 90일"은 이날부터 센다 */
  checkedOn: string;
  toolCount: number;
}
