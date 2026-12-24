/**
 * 별이 언제 몰렸는지 계산하는 규칙. 네트워크도 파일도 쓰지 않는다.
 * 유행한 때 = 공개 뒤 늘어난 별의 절반 이상이 몰린 가장 짧은 연속한 달. 화면 안내(trend-section.tsx)와 같은 말이다.
 */
export const BURST_SHARE = 0.5;
/** "지금"을 재는 길이. 달 이름과 상관없이 최근 30일을 본다 */
export const PACE_DAYS = 30;
/** 저장소를 비공개로 먼저 만드는 일이 많아, 만든 날 대신 별이 이만큼 모인 날을 공개한 때로 본다 */
export const OPEN_STARS = 10;
const DAY_MS = 86_400_000;

/** @typedef {[day: string, count: number]} Daily */
/** @typedef {{ from: string, to: string, share: number }} Burst */

const dayAt = (/** @type {number} */ ms) => new Date(ms).toISOString().slice(0, 10);
const monthIndex = (/** @type {string} */ month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
const monthAt = (/** @type {number} */ index) => `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
const sum = (/** @type {readonly number[]} */ list) => list.reduce((a, b) => a + b, 0);

/**
 * GitHub 의 주 단위 응답(최근 주가 먼저, days 는 일요일부터)을 날짜순으로 편다
 * @param {readonly { week: number, days: readonly number[] }[]} weeks
 * @returns {Daily[]}
 */
export const dailyFromWeeks = (weeks) =>
  [...weeks].sort((a, b) => a.week - b.week).flatMap(({ week, days }) => days.map((count, i) => /** @type {Daily} */ ([dayAt(week * 1000 + i * DAY_MS), count])));

/**
 * 저장소 여러 개를 하나로 볼 때 날마다 더한다
 * @param {readonly (readonly Daily[])[]} lists
 * @returns {Daily[]}
 */
export function addGains(lists) {
  const total = new Map();
  for (const [day, count] of lists.flat()) total.set(day, (total.get(day) ?? 0) + count);
  return [...total].sort(([a], [b]) => a.localeCompare(b));
}

/**
 * @param {readonly Daily[]} daily
 * @returns {Map<string, number>}
 */
export function monthlyGains(daily) {
  const months = new Map();
  for (const [day, count] of daily) months.set(day.slice(0, 7), (months.get(day.slice(0, 7)) ?? 0) + count);
  return months;
}

/**
 * 길이가 같으면 더 많이 몰린 구간, 그것도 같으면 이른 구간
 * @param {ReadonlyMap<string, number>} months
 * @returns {Burst | null}
 */
export function burstOf(months) {
  const total = sum([...months.values()]);
  if (total <= 0) return null;
  const indexes = [...months.keys()].map(monthIndex);
  const [first, last] = [Math.min(...indexes), Math.max(...indexes)];
  const counts = Array.from({ length: last - first + 1 }, (_, i) => months.get(monthAt(first + i)) ?? 0);
  for (let length = 1; length <= counts.length; length++) {
    const windows = counts.slice(0, counts.length - length + 1).map((_, at) => sum(counts.slice(at, at + length)));
    const most = Math.max(...windows);
    if (most < total * BURST_SHARE) continue;
    const at = windows.indexOf(most);
    return { from: monthAt(first + at), to: monthAt(first + at + length - 1), share: Math.round((most / total) * 100) };
  }
  return null;
}

/**
 * 최근 30일에 는 별이, 별이 가장 많이 는 30일의 몇 퍼센트인가. 견줄 앞날이 없으면 null
 * @param {readonly Daily[]} daily
 * @param {string} today
 * @returns {number | null}
 */
export function paceOf(daily, today) {
  const start = daily.findIndex(([, count]) => count > 0);
  const counts = new Map(daily);
  if (start < 0) return null;
  const [from, to] = [Date.parse(daily[start][0]), Date.parse(today)];
  const days = Array.from({ length: Math.round((to - from) / DAY_MS) + 1 }, (_, i) => counts.get(dayAt(from + i * DAY_MS)) ?? 0);
  if (days.length <= PACE_DAYS) return null;
  const windows = days.slice(PACE_DAYS - 1).map((_, i) => sum(days.slice(i, i + PACE_DAYS)));
  return Math.round((windows[windows.length - 1] / Math.max(...windows)) * 100);
}

/**
 * @param {readonly Daily[]} daily
 * @returns {string | null}
 */
export function openedOn(daily) {
  let total = 0;
  for (const [day, count] of daily) if ((total += count) >= OPEN_STARS) return day;
  return null;
}

/**
 * 이벤트 자료는 최근 달일수록 크게 빠진다. 같은 달 GitHub 전체의 별 이벤트 건수로 나눠, 빠진 만큼 되돌린 상대 크기로 바꾼다
 * @param {ReadonlyMap<string, number>} months 이 저장소의 달별 건수
 * @param {ReadonlyMap<string, number>} totals GitHub 전체의 하루 평균 건수(달별)
 * @returns {Map<string, number>}
 */
export const correctGaps = (months, totals) =>
  new Map([...months].flatMap(([month, count]) => (totals.get(month) ? [/** @type {[string, number]} */ ([month, count / /** @type {number} */ (totals.get(month))])] : [])));

/**
 * 화면에 적을 구간을 정한다. 두 자료가 시작과 끝 모두 한 달 안쪽으로 다르면 원본 그대로, 겹치기만 하면 둘을 덮게 넓히고, 겹치지 않으면 정하지 않는다
 * @param {{ from: string, to: string } | null} ours
 * @param {{ from: string, to: string } | null} theirs
 * @returns {{ from: string, to: string, check: "match" | "widened" } | null}
 */
export function settle(ours, theirs) {
  if (!ours || !theirs) return null;
  const isNear = (/** @type {string} */ a, /** @type {string} */ b) => Math.abs(monthIndex(a) - monthIndex(b)) <= 1;
  if (isNear(ours.from, theirs.from) && isNear(ours.to, theirs.to)) return { from: ours.from, to: ours.to, check: "match" };
  if (ours.from > theirs.to || theirs.from > ours.to) return null;
  const [from, to] = [[ours.from, theirs.from].sort()[0], [ours.to, theirs.to].sort()[1]];
  return { from, to, check: "widened" };
}
