/**
 * 판 번호 읽기와 견주기(순수 함수).
 * 자료의 판은 "v2.6.7. v2.6.0(12-17)에서 …" 같은 문장이고, 저장소의 태그는 "rust-v0.180.0"처럼 꾸러미 이름이 붙는다.
 * 그래서 자료에 적힌 판과 같은 태그를 먼저 찾고, 같은 꾸러미 안에서만 더 높은 판을 찾는다.
 */
const PATTERN = /(?<date>\d{4}-\d{2}-\d{2})|(?<nums>\d+(?:\.\d+)+)(?:[-.]?(?<pre>canary|nightly|dev|alpha|beta|preview|rc|a(?=\d)|b(?=\d))[.-]?(?<preNums>\d+(?:\.\d+)*)?)?/gi;
/** 시험판의 순서. 날마다 나오는 판(canary 등)은 견주지 않는다 */
const STAGES = { alpha: 1, a: 1, preview: 2, beta: 2, b: 2, rc: 3 };
const FINAL = 9;
const DAILY = 0;
/** 이보다 큰 첫 숫자는 해를 뜻한다 */
const YEAR = 2000;
/** 자료에 견줄 판이 없을 때, 이만큼 뒤에 나온 배포가 있으면 다시 보게 한다 */
const LATER_DAYS = 30;
const DAY_MS = 86_400_000;

const numbers = (/** @type {string | undefined} */ text) => (text ? text.split(/[.-]/).map(Number) : []);

/** 글에 적힌 판을 적힌 순서대로 */
export const readVersions = (/** @type {string} */ text) =>
  [...text.matchAll(PATTERN)].map((m) => {
    const { date, nums, pre, preNums } = m.groups;
    return { text: m[0], index: m.index, isDate: Boolean(date), parts: numbers(date ?? nums), stage: pre ? (STAGES[pre.toLowerCase()] ?? DAILY) : FINAL, preParts: numbers(preNums) };
  });

/** 태그를 꾸러미 이름과 판으로 나눈다. 판이 없으면 null */
export function readTag(/** @type {string} */ tag) {
  const [version] = readVersions(tag);
  return version ? { tag, version, series: tag.slice(0, version.index).replace(/v$/i, "") } : null;
}

const compareParts = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
};
export const compare = (a, b) => compareParts(a.parts, b.parts) || a.stage - b.stage || compareParts(a.preParts, b.preParts);
const isSame = (a, b) => a.isDate === b.isDate && compare(a, b) === 0;
const isHigher = (a, b) => a.isDate === b.isDate && compare(a, b) > 0;

/** 번호를 다시 매긴 저장소에는 옛날에 나온 더 높은 번호가 남아 있다. 자료의 판보다 먼저 나온 배포는 새 판이 아니다 */
const isBefore = (a, b) => Boolean(a && b) && Date.parse(a) < Date.parse(b);

function levelOf(from, to) {
  const at = to.parts.findIndex((n, i) => n !== (from.parts[i] ?? 0));
  if (at === 0) return to.parts[0] >= YEAR ? "minor" : "major";
  return at === 1 || (at > 0 && to.isDate) ? "minor" : "patch";
}

const found = (from, to) => ({ status: "newer", from: from.text, tag: to.tag, publishedAt: to.publishedAt, level: levelOf(from, to.version) });

/** 자료의 판이 있는 꾸러미들. 우연히 같은 번호를 쓰는 꾸러미가 있으면 자료의 날짜에 나온 쪽만 남긴다 */
function seriesOf(versions, entries, date) {
  const all = [...new Set(entries.map((e) => e.series))].flatMap((series) => {
    const own = entries.filter((e) => e.series === series);
    const base = versions.find((v) => own.some((e) => isSame(e.version, v)));
    if (!base) return [];
    const since = own.find((e) => isSame(e.version, base)).publishedAt;
    return [{ own, base, since, onDate: Boolean(since?.startsWith(date)) }];
  });
  return all.filter((s) => s.onDate || !all.some((other) => other.onDate && other.base === s.base));
}

/** 자료와 같은 판이 있는 꾸러미마다, 그보다 높은 판을 찾는다 */
function findInSeries(versions, entries, date) {
  const results = seriesOf(versions, entries, date).map(({ own, base, since }) => {
    const allowed = own.filter((e) => (base.stage === FINAL ? e.version.stage === FINAL && !e.isPrerelease : e.version.stage !== DAILY));
    const top = allowed.filter((e) => isHigher(e.version, base) && !isBefore(e.publishedAt, since)).sort((a, b) => compare(b.version, a.version))[0];
    return top ? found(base, top) : { status: "same" };
  });
  return results.find((r) => r.status === "newer") ?? results[0] ?? null;
}

/**
 * @param {{ label: string, date: string, releases: { tag: string, publishedAt: string | null, isPrerelease: boolean }[], latest: { tag: string, publishedAt: string | null, isPrerelease: boolean } | null, tags: string[], olderTags?: string[] }} input
 *   tags 는 배포가 없을 때만 쓰고, olderTags 는 목록에서 밀려난 판을 이름으로 찾은 태그라 늘 함께 본다
 * @returns {{ status: "same" | "unknown" } | { status: "later", tag: string, publishedAt: string } | { status: "newer", from: string, tag: string, publishedAt: string | null, level: "major" | "minor" | "patch" }}
 */
export function findNewer({ label, date, releases, latest, tags, olderTags = [] }) {
  const read = (list) => list.flatMap((r) => { const t = readTag(r.tag); return t ? [{ ...r, ...t }] : []; });
  const released = read(latest ? [...releases, latest] : releases);
  const names = released.length > 0 ? olderTags : [...tags, ...olderTags];
  const entries = [...released, ...read(names.map((tag) => ({ tag, publishedAt: null, isPrerelease: false })))];
  const versions = readVersions(label);
  const inSeries = findInSeries(versions, entries, date);
  if (inSeries) return inSeries;

  // 자료의 판이 목록에서 밀려났다. 대표 배포가 바로 이어지는 판이면 그것과 견준다
  const top = latest && !isBefore(latest.publishedAt, date) && readTag(latest.tag);
  const base = top && versions.find((v) => isHigher(top.version, v) && (top.version.parts[0] - v.parts[0] <= 1));
  if (base) return found(base, { ...latest, version: top.version });
  if (latest?.publishedAt && Date.parse(latest.publishedAt) - Date.parse(date) > LATER_DAYS * DAY_MS) return { status: "later", tag: latest.tag, publishedAt: latest.publishedAt };
  return { status: "unknown" };
}
