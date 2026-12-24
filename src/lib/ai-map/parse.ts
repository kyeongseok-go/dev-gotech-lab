import { isRestricted, KINDS, LIMITS, TIERS, type FieldData, type Pick, type Tool } from "./types";

/**
 * 자료 파일 검사. 밖에서 조사해 온 글이라 형식과 주소를 모두 확인하고, 틀리면 무엇이 틀렸는지 모아서 알린다.
 * 조사 쪽 검사기(check.py)와 같은 규칙이고, 화면이 아는 항목만 남긴다.
 */
type Json = Record<string, unknown>;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** 읽으면서 문제를 모으는 도구. 문제가 있으면 빈 값을 돌려주고 계속 읽는다 */
function reader(where: string, data: Json, problems: string[]) {
  const fail = (message: string) => void problems.push(`${where}: ${message}`);
  const text = (key: string): string => {
    const v = data[key];
    if (typeof v === "string" && v.trim()) return v.trim();
    fail(`${key} 이(가) 비었거나 글자가 아닙니다`);
    return "";
  };
  const orNull = (key: string): string | null => (data[key] === null || data[key] === undefined ? null : text(key));
  const url = (key: string): string => {
    const v = text(key);
    if (v && !isHttps(v)) fail(`${key} 주소는 https 여야 합니다 (${v})`);
    return v;
  };
  const day = (key: string): string => {
    const v = text(key);
    if (v && !isDay(v)) fail(`${key} 는 YYYY-MM-DD 날짜여야 합니다 (${v})`);
    return v;
  };
  const oneOf = <T extends string>(key: string, list: readonly T[], label = key): T => {
    const v = data[key] as T;
    if (!list.includes(v)) fail(`${label} 값 ${JSON.stringify(v)} 은(는) ${list.join(", ")} 가운데 하나여야 합니다`);
    return v;
  };
  const child = (key: string): Json => {
    if (isObject(data[key])) return data[key];
    fail(`${key} 항목이 없습니다`);
    return {};
  };
  const list = (key: string): Json[] => {
    const v = data[key];
    if (Array.isArray(v) && v.every(isObject)) return v;
    fail(`${key} 는 목록이어야 합니다`);
    return [];
  };
  return { fail, text, orNull, url, urlOrNull: (key: string) => (data[key] == null ? null : url(key)), day, dayOrNull: (key: string) => (data[key] == null ? null : day(key)), oneOf, child, list };
}

function isHttps(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
function isDay(value: string): boolean {
  const at = new Date(`${value}T00:00:00Z`);
  return DAY.test(value) && !Number.isNaN(at.getTime()) && at.toISOString().startsWith(value);
}

function parseSnapshot(where: string, data: unknown, problems: string[]): Tool["snapshot"] {
  if (data == null) return null;
  const r = reader(`${where} snapshot`, isObject(data) ? data : {}, problems);
  const top = r.list("top").map((row) => {
    const name = reader(`${where} snapshot`, row, problems).text("name");
    if (typeof row.score !== "number" && typeof row.score !== "string") r.fail("score 는 숫자나 글자여야 합니다");
    return { name, score: String(row.score), unit: typeof row.unit === "string" && row.unit ? row.unit : null };
  });
  return { date: r.day("date"), url: r.url("url"), top };
}

/** 이런 말이 문장에 있으면 사용 조건 칸(terms)을 꼭 적는다. 표시할 조건이 아니면 null 로 적는다 */
const TERMS_WORDS = /상업|상용|연매출|라이선스|별도 계약|제외 지역/;

function parseTerms(where: string, data: Json, problems: string[]): Tool["terms"] {
  if (data.terms === undefined) {
    const texts = [data.avoidWhen, data.korea, isObject(data.price) ? data.price.note : "", isObject(data.latest) ? data.latest.label : "", data.license];
    const found = texts.find((t) => typeof t === "string" && (TERMS_WORDS.test(t) || isRestricted(t)));
    if (found) problems.push(`${where}: 사용 조건이 적힌 문장이 있는데 terms 가 없습니다. 조건이 아니면 null 로 적으세요 (${String(found)})`);
    return null;
  }
  if (data.terms === null) return null;
  const r = reader(`${where} terms`, isObject(data.terms) ? data.terms : {}, problems);
  const given = isObject(data.terms) && Array.isArray(data.terms.limits) ? data.terms.limits : [];
  if (given.length === 0) r.fail("limits 가 하나는 있어야 합니다");
  for (const v of given) if (!LIMITS.includes(v)) r.fail(`limits 값 ${JSON.stringify(v)} 은(는) ${LIMITS.join(", ")} 가운데 하나여야 합니다`);
  return { limits: LIMITS.filter((l) => given.includes(l)), note: r.text("note") };
}

function parseTool(file: string, data: Json, field: string, problems: string[]): Tool {
  const where = `${file} ${typeof data.id === "string" ? data.id : "(id 없음)"}`;
  const r = reader(where, data, problems);
  const id = r.text("id");
  if (id && !SLUG.test(id)) r.fail("id 는 영문 소문자, 숫자, 붙임표만 씁니다");
  const price = reader(where, r.child("price"), problems);
  const links = reader(where, r.child("links"), problems);
  const latest = data.latest == null ? null : reader(where, r.child("latest"), problems);
  const sources = r.list("sources").map((s) => {
    const source = reader(`${where} sources`, s, problems);
    return { title: source.text("title"), url: source.url("url") };
  });
  if (sources.length === 0) r.fail("sources 가 하나는 있어야 합니다");
  const also = Array.isArray(data.also) ? data.also.filter((v): v is string => typeof v === "string" && v !== field) : [];
  const aliases = data.aliases ?? [];
  if (!Array.isArray(aliases) || !aliases.every((v) => typeof v === "string" && v.trim())) r.fail("aliases 는 글자 목록이어야 합니다");
  const isBenchmark = field === "benchmark";
  const tool: Tool = {
    id, name: r.text("name"), aliases: aliases as string[], maker: r.text("maker"), kind: r.oneOf("kind", KINDS),
    oneLine: r.text("oneLine"), useWhen: r.text("useWhen"), avoidWhen: r.text("avoidWhen"),
    price: { tier: price.oneOf("tier", TIERS, "price.tier"), note: price.text("note") },
    license: r.orNull("license"), terms: parseTerms(where, data, problems), released: r.orNull("released"),
    latest: latest && { label: latest.text("label"), date: latest.dayOrNull("date") },
    korea: r.orNull("korea"), also,
    links: { site: links.urlOrNull("site"), docs: links.urlOrNull("docs"), repo: links.urlOrNull("repo") },
    sources, claim: r.orNull("claim"), verifiedAt: r.day("verifiedAt"),
    measures: isBenchmark ? r.text("measures") : null, misses: isBenchmark ? r.text("misses") : null,
    snapshot: isBenchmark ? parseSnapshot(where, data.snapshot, problems) : null,
  };
  if (!tool.links.site && !tool.links.repo) r.fail("links 에 site 나 repo 주소가 있어야 합니다");
  return tool;
}

/** 파일 하나를 읽는다. 찾은 문제는 problems 에 더한다 */
export function parseField(file: string, raw: string, problems: string[]): FieldData | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    problems.push(`${file}: JSON 을 읽지 못했습니다 (${(error as Error).message})`);
    return null;
  }
  if (!isObject(data)) {
    problems.push(`${file}: 맨 바깥이 JSON 객체여야 합니다`);
    return null;
  }
  const r = reader(file, data, problems);
  const id = r.text("field");
  if (id && `${id}.json` !== file) r.fail(`파일 이름이 분야(${id})와 다릅니다`);
  const picks = r.list("picks").map((p, i): Pick => {
    const pick = reader(`${file} picks[${i}]`, p, problems);
    return { situation: pick.text("situation"), pick: pick.text("pick"), why: pick.text("why"), alternative: pick.orNull("alternative"), source: pick.url("source") };
  });
  const tools = r.list("tools").map((t) => parseTool(file, t, id, problems));
  if (tools.length === 0) r.fail("tools 가 비었습니다");
  return { id, summary: r.text("summary"), picks, tools };
}
