import { FIELDS } from "./fields";
import type { ToolBrief } from "./view";

/** 주소에 남는 고른 상태. ?field=&tool= 은 지도, 나머지는 목록 거르기 */
export interface MapQuery {
  field: string;
  tool: string;
  q: string;
  free: boolean;
  open: boolean;
  korea: boolean;
  recent: boolean;
}
export type Flag = "free" | "open" | "korea" | "recent";

export const FLAGS: readonly { key: Flag; label: string }[] = [
  { key: "free", label: "무료로 시작" },
  { key: "open", label: "오픈소스" },
  { key: "korea", label: "한국 이용 정보 있음" },
  { key: "recent", label: "최근 90일 변화" },
];
const RECENT_DAYS = 90;
const DAY_MS = 86_400_000;

export const EMPTY_QUERY: MapQuery = { field: "", tool: "", q: "", free: false, open: false, korea: false, recent: false };

const slugOr = (v: string | null) => (v && /^[a-z0-9-]+$/.test(v) ? v : "");

export function parseQuery(search: string): MapQuery {
  const p = new URLSearchParams(search);
  const flags = Object.fromEntries(FLAGS.map(({ key }) => [key, p.get(key) === "1"])) as Record<Flag, boolean>;
  return { field: slugOr(p.get("field")), tool: slugOr(p.get("tool")), q: (p.get("q") ?? "").slice(0, 60), ...flags };
}

export function toSearch(query: MapQuery): string {
  const p = new URLSearchParams();
  for (const key of ["field", "tool", "q"] as const) if (query[key]) p.set(key, query[key]);
  for (const { key } of FLAGS) if (query[key]) p.set(key, "1");
  const search = p.toString();
  return search && `?${search}`;
}

export const isFiltered = (query: MapQuery) => query.q.trim() !== "" || FLAGS.some(({ key }) => query[key]);

/** 돈을 내지 않고 시작할 수 있는 등급. 가격을 확인하지 못한 도구는 넣지 않는다 */
const FREE_TIERS: readonly string[] = ["free", "freemium", "open"];
/** 띄어쓰기, 붙임표, 점은 사람마다 다르게 적는다 */
export const squash = (s: string) => s.toLowerCase().replace(/[\s\-_./·]+/g, "");

/** 부르는 이름에 바로 맞는가. 설명에만 맞는 것보다 먼저 보여 준다 */
export const isNamed = (tool: Pick<ToolBrief, "name" | "aliases">, q: string) => [tool.name, ...tool.aliases].some((name) => squash(name).includes(squash(q)));

/** 분야 이름과 하려는 일로도 찾는다 */
const FIELD_WORDS = new Map(FIELDS.map(({ id, name, intent }) => [id, `${name} ${intent}`]));

/** checkedOn 은 자료를 확인한 날짜. "최근"을 보는 사람의 시계가 아니라 자료 기준으로 센다 */
export function matchTool(tool: ToolBrief, query: MapQuery, checkedOn: string): boolean {
  if (query.free && !FREE_TIERS.includes(tool.tier)) return false;
  if (query.open && !tool.isOpen) return false;
  if (query.korea && !tool.hasKorea) return false;
  if (query.recent && !(tool.date && Date.parse(checkedOn) - Date.parse(tool.date) <= RECENT_DAYS * DAY_MS)) return false;
  return isNamed(tool, query.q) || squash(`${tool.id} ${tool.maker} ${tool.line} ${FIELD_WORDS.get(tool.field) ?? ""}`).includes(squash(query.q));
}
