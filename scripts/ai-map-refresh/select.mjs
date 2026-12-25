/** 오늘 다시 볼 도구 고르기(순수 함수) */
import { daysBetween } from "./rules.mjs";

/** 변화의 무게. 틀리면 읽는 사람이 손해 보는 것부터 */
const WEIGHTS = { missing: 100, archived: 90, license: 85, moved: 80, "release-major": 60, "license-file": 50, stale: 40, "release-minor": 30, "release-later": 20, "release-patch": 10 };
/** 이 무게부터는 저장소 없는 도구의 자리까지 쓴다 */
const SEVERE = 80;
/** 오래 못 본 도구에 하루 1점씩 더하는 한도. 큰일보다 앞서지는 못한다 */
const MAX_AGE_POINTS = 30;
/** 저장소가 없는 도구에 남겨 두는 자리와, 다시 보기까지 두는 날 */
const PLAIN_SHARE = 0.3;
const PLAIN_MIN_DAYS = 7;

export function scoreOf({ tool, changes }, today) {
  const weight = Math.max(...changes.map((c) => WEIGHTS[c.type]));
  return weight >= SEVERE ? weight : weight + Math.min(Math.max(daysBetween(tool.verifiedAt, today), 0), MAX_AGE_POINTS);
}

const byAge = (a, b) => a.tool.verifiedAt.localeCompare(b.tool.verifiedAt) || a.tool.id.localeCompare(b.tool.id);

/** 저장소가 없는 도구를 확인한 날이 오래된 순서로 */
export const plainQueue = (plain, today) =>
  plain
    .map((tool) => ({ tool, days: daysBetween(tool.verifiedAt, today) }))
    .filter(({ days }) => days >= PLAIN_MIN_DAYS)
    .map(({ tool, days }) => ({ tool, changes: [{ type: "old", text: `확인한 지 ${days}일(${tool.verifiedAt})`, url: tool.links.site ?? tool.links.repo }] }))
    .sort(byAge);

/** 변화가 있는 도구를 중요한 순서로 */
export const rank = (changed, today) => changed.map((row) => ({ row, score: scoreOf(row, today) })).sort((a, b) => b.score - a.score || byAge(a.row, b.row)).map(({ row }) => row);

export function pickToday({ changed, plain, today, limit }) {
  const ranked = rank(changed, today);
  const queue = plainQueue(plain, today);
  const severe = ranked.filter((row) => scoreOf(row, today) >= SEVERE).length;
  const kept = Math.min(queue.length, Math.ceil(limit * PLAIN_SHARE), Math.max(limit - severe, 0));
  const top = ranked.slice(0, limit - kept);
  return [...top, ...queue.slice(0, limit - top.length)];
}
