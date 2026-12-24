import type { ExplorerData, FieldView, PickView, ToolLink } from "./explorer";
import { KINDS, TIERS, type Limit, type Pick } from "./types";
import { toolHref, type ToolBrief } from "./view";

/**
 * /ai-map 이 브라우저로 보내는 자료의 모양. 도구가 200개쯤이라 필드 이름과 빈 값만으로도 수십 KB 가 되고,
 * 그것이 HTML 안에 따옴표까지 이스케이프되어 실린다. 그래서 도구는 순서를 정한 배열로, 비면 0 으로 보내고
 * 뒤쪽의 0 은 자른다. 화면은 unpackMap 으로 편 ToolBrief 와 PickView 만 쓴다.
 */
type OrZero<T> = T | 0;
export type PackedTool = [
  id: string, name: string, maker: string, kind: number, tier: number, line: string,
  date?: OrZero<string>, flags?: number, aliases?: OrZero<string[]>, also?: OrZero<string[]>, limits?: OrZero<Limit[]>, limitNote?: OrZero<string>,
];

/** 도구의 이름과 주소는 도구 자료에 이미 있어 id 만 보낸다 */
export interface PackedPick {
  situation: string;
  why: string;
  source: string;
  pick: string;
  alternative?: string;
  limit?: { id: string; misses: string };
}

export interface PackedField {
  id: string;
  name: string;
  intent: string;
  summary: string;
  picks: PackedPick[];
  tools: PackedTool[];
}

const OPEN = 1;
const KOREA = 2;
const listOr0 = <T>(list: T[]): OrZero<T[]> => (list.length > 0 ? list : 0);

export function packTool(t: ToolBrief): PackedTool {
  const full: PackedTool = [
    t.id, t.name, t.maker, KINDS.indexOf(t.kind), TIERS.indexOf(t.tier), t.line,
    t.date ?? 0, (t.isOpen ? OPEN : 0) + (t.hasKorea ? KOREA : 0), listOr0(t.aliases), listOr0(t.also), listOr0(t.limits), t.limitNote ?? 0,
  ];
  return full.slice(0, full.findLastIndex((v) => v !== 0) + 1) as PackedTool;
}

function unpackTool(field: string, [id, name, maker, kind, tier, line, date, flags = 0, aliases, also, limits, limitNote]: PackedTool): ToolBrief {
  return {
    id, name, aliases: aliases || [], maker, kind: KINDS[kind], field, also: also || [], line, tier: TIERS[tier], date: date || null,
    isOpen: (flags & OPEN) !== 0, hasKorea: (flags & KOREA) !== 0, limits: limits || [], limitNote: limitNote || null,
  };
}

export const packPick = ({ situation, why, pick, alternative, source }: Pick, limit: { id: string; misses: string } | null): PackedPick => ({
  situation, why, source, pick, ...(alternative && { alternative }), ...(limit && { limit: { id: limit.id, misses: limit.misses } }),
});

export function unpackPick({ situation, why, source, pick, alternative, limit }: PackedPick, linkOf: (id: string) => ToolLink): PickView {
  return {
    situation, why, source,
    tool: linkOf(pick),
    alternative: alternative ? linkOf(alternative) : null,
    limit: limit ? { tool: linkOf(limit.id), misses: limit.misses } : null,
  };
}

/** 받은 자료를 화면이 쓰는 모양으로 편다 */
export function unpackMap(packed: ExplorerData["fields"]): { fields: FieldView[]; tools: ToolBrief[] } {
  const tools = packed.flatMap((f) => f.tools.map((t) => unpackTool(f.id, t)));
  const links = new Map(tools.map(({ id, name, field }) => [id, { id, name, href: toolHref(field, id) }]));
  const linkOf = (id: string): ToolLink => {
    const link = links.get(id);
    if (!link) throw new Error(`고르는 법이 가리키는 도구 ${id} 이(가) 없습니다`);
    return link;
  };
  return {
    tools,
    fields: packed.map(({ id, name, intent, summary, picks }) => ({ id, name, intent, summary, picks: picks.map((p) => unpackPick(p, linkOf)) })),
  };
}
