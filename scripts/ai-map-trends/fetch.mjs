#!/usr/bin/env node
/**
 * 뜨는 오픈소스의 유행한 달을 다시 계산한다. 사람이 필요할 때 손으로 돌린다(빌드와 화면은 외부로 요청하지 않는다).
 *   node scripts/ai-map-trends/fetch.mjs            list.json 의 저장소를 모두 받아 stars.json 을 새로 쓴다
 * 원본: GitHub 의 날마다 는 별 수(GET /repos/{owner}/{repo}/stargazers/history). gh 로그인이 필요하다.
 *       별을 거둔 사람은 빠진 지금의 별만 센다.
 * 견줌: ClickHouse 공개 자료의 GitHub 이벤트(WatchEvent). 따로 모은 자료지만 최근 달일수록 크게 빠져서, 전체 건수로 보정한 뒤 견준다.
 */
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { addGains, burstOf, correctGaps, dailyFromWeeks, monthlyGains, openedOn, paceOf, settle } from "./burst.mjs";

const run = promisify(execFile);
const DIR = path.join(import.meta.dirname, "../../content/ai-map-trends");
const EVENTS_URL = "https://play.clickhouse.com/?user=play";
const API_VERSION = "2026-03-10";
const WEEKS_PER_PAGE = 30;
/** 요청 사이에 쉬는 시간. 저장소마다 두세 번만 부른다 */
const PAUSE_MS = 1_000;
const REPO = /^[\w.-]+\/[\w.-]+$/;

const pause = () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
const gh = async (/** @type {string} */ url) => JSON.parse((await run("gh", ["api", "-H", `X-GitHub-Api-Version: ${API_VERSION}`, url], { maxBuffer: 1 << 24 })).stdout);

/** 만든 날까지 거슬러 모든 주를 받는다 */
async function dailyOf(/** @type {string} */ repo) {
  const weeks = [];
  for (let page = 1; ; page++) {
    const rows = await gh(`repos/${repo}/stargazers/history?per_page=${WEEKS_PER_PAGE}&page=${page}`);
    weeks.push(...rows);
    await pause();
    if (rows.length < WEEKS_PER_PAGE) return dailyFromWeeks(weeks);
  }
}

async function query(/** @type {string} */ sql) {
  const response = await fetch(EVENTS_URL, { method: "POST", body: `${sql} FORMAT JSONCompact` });
  if (!response.ok) throw new Error(`이벤트 자료를 받지 못했습니다 (${response.status})`);
  return (await response.json()).data;
}

/** 저장소 이름별 날짜 목록 */
async function eventsOf(/** @type {string[]} */ names) {
  const list = names.map((n) => `'${n}'`).join(",");
  const rows = await query(`SELECT repo_name, toDate(created_at) AS day, count() FROM github_events WHERE event_type = 'WatchEvent' AND repo_name IN (${list}) GROUP BY repo_name, day ORDER BY day`);
  const byRepo = new Map(names.map((n) => [n, []]));
  for (const [name, day, count] of rows) byRepo.get(name).push([day, Number(count)]);
  return byRepo;
}

/** GitHub 전체의 별 이벤트가 달마다 하루 평균 몇 건 잡혔나. 자료가 빠진 정도를 재는 데 쓴다 */
const totalsOf = async (/** @type {string} */ since) =>
  new Map((await query(`SELECT formatDateTime(created_at, '%Y-%m') AS month, count() / uniq(toDate(created_at)) FROM github_events WHERE event_type = 'WatchEvent' AND created_at >= '${since}-01' GROUP BY month ORDER BY month`)).map(([month, mean]) => [month, Number(mean)]));

async function main() {
  const { items } = JSON.parse(await fs.readFile(path.join(DIR, "list.json"), "utf8"));
  const sources = items.map((item) => ({ id: item.id, opened: item.opened, repos: item.countFrom ?? [item.repo], names: [...(item.countFrom ?? [item.repo]), ...(item.formerly ?? [])] }));
  const wrong = sources.flatMap((s) => s.names).filter((n) => !REPO.test(n));
  if (wrong.length > 0) throw new Error(`저장소 이름이 이상합니다: ${wrong.join(", ")}`);

  const events = await eventsOf(sources.flatMap((s) => s.names));
  const days = [...events.values()].flat().map(([day]) => day).sort();
  const [since, eventsUntil] = [days[0].slice(0, 7), days[days.length - 1]];
  const totals = await totalsOf(since);
  const fetchedOn = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const result = {};
  for (const { id, opened, repos, names } of sources) {
    const lists = [];
    for (const repo of repos) lists.push(await dailyOf(repo));
    const daily = addGains(lists).filter(([day]) => day <= fetchedOn);
    const months = monthlyGains(daily);
    const theirs = burstOf(correctGaps(monthlyGains(addGains(names.map((n) => events.get(n)))), totals));
    result[id] = {
      opened: opened ?? openedOn(daily),
      burst: settle(burstOf(months), theirs),
      pace: paceOf(daily, fetchedOn),
      months: Object.fromEntries([...months].filter(([, count]) => count > 0)),
    };
    console.log(id, JSON.stringify({ opened: result[id].opened, burst: result[id].burst, pace: result[id].pace, events: theirs && `${theirs.from}~${theirs.to}` }));
  }
  await fs.writeFile(path.join(DIR, "stars.json"), `${JSON.stringify({ fetchedOn, eventsUntil, items: result }, null, 2)}\n`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
