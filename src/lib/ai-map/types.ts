export const KINDS = ["app", "agent", "model", "api", "opensource", "framework", "skill", "benchmark", "concept"] as const;
export type Kind = (typeof KINDS)[number];
export const TIERS = ["free", "freemium", "paid", "usage", "open", "unknown"] as const;
export type Tier = (typeof TIERS)[number];

export interface Source {
  title: string;
  url: string;
}

export interface Tool {
  id: string;
  name: string;
  maker: string;
  kind: Kind;
  oneLine: string;
  useWhen: string;
  avoidWhen: string;
  price: { tier: Tier; note: string };
  license: string | null;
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
  /** 자료에서 가장 늦은 확인 날짜. "최근 90일"은 이날부터 센다 */
  checkedOn: string;
  toolCount: number;
}
