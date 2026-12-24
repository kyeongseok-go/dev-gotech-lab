import fs from "node:fs";
import path from "node:path";
import { getAiMap } from "./load";
import type { Burst, TrendItem, Trends } from "./trends";
import type { AiMap } from "./types";
import { toolHref } from "./view";

const DATA_DIR = path.join(process.cwd(), "content", "ai-map-trends");
const GROUPS = [{ id: "skill", name: "스킬 묶음" }, { id: "app", name: "에이전트와 도구" }] as const;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** 사람이 고른 목록(list.json) */
interface Listed {
  id: string;
  group: string;
  repo: string;
  countNote?: string;
  /** 지도에 자리가 없는 저장소만 */
  outside?: { name: string; maker: string; what: string; notice: string | null; aliases: string[] };
}
/** scripts/ai-map-trends/fetch.mjs 가 쓴 기록(stars.json) */
interface Counted {
  opened: string | null;
  burst: Burst | null;
  pace: number | null;
  months: Record<string, number>;
}

function monthsBetween(from: string, to: string): string[] {
  const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
  return Array.from({ length: index(to) - index(from) + 1 }, (_, i) => {
    const at = index(from) + i;
    return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, "0")}`;
  });
}

function checkItem(item: Listed, count: Counted | undefined, map: AiMap): string[] {
  const isKnown = map.fields.some((f) => f.tools.some((t) => t.id === item.id));
  const months = [...Object.keys(count?.months ?? {}), ...(count?.burst ? [count.burst.from, count.burst.to] : [])];
  return [
    !GROUPS.some((g) => g.id === item.group) && `모르는 묶음입니다 (${item.group})`,
    !/^[\w.-]+\/[\w.-]+$/.test(item.repo) && `저장소 이름이 이상합니다 (${item.repo})`,
    isKnown === Boolean(item.outside) && (isKnown ? "지도에 있는 도구라 outside 를 적지 않습니다" : "지도에 없는 저장소입니다. outside 에 무엇인지 적으세요"),
    !count?.opened && "별 기록이 없습니다. node scripts/ai-map-trends/fetch.mjs 를 돌리세요",
    months.some((m) => !MONTH.test(m)) && "달은 YYYY-MM 이어야 합니다",
  ].filter((p) => p !== false).map((p) => `${item.id}: ${p}`);
}

function toItem(item: Listed, { opened, burst, pace, months: gains }: Counted, months: readonly string[], map: AiMap): TrendItem {
  const field = map.fields.find((f) => f.tools.some((t) => t.id === item.id));
  const tool = field?.tools.find((t) => t.id === item.id);
  const most = Math.max(...Object.values(gains));
  const about = field && tool
    ? { name: tool.name, what: tool.oneLine, notice: null, aliases: [], href: toolHref(field.id, tool.id), isOutside: false }
    : { name: item.outside!.name, what: item.outside!.what, notice: item.outside!.notice, aliases: item.outside!.aliases, href: `https://github.com/${item.repo}`, isOutside: true };
  return {
    id: item.id, ...about, opened: opened!.slice(0, 7), burst, pace,
    heights: months.map((m) => Math.round(((gains[m] ?? 0) / most) * 100)), countNote: item.countNote ?? null,
  };
}

/** 최근에 유행한 순서. 순위가 아니라 시간순이다 */
const byBurst = (a: TrendItem, b: TrendItem) =>
  (b.burst?.to ?? "").localeCompare(a.burst?.to ?? "") || (b.burst?.from ?? "").localeCompare(a.burst?.from ?? "") || a.name.localeCompare(b.name, "ko");

export function loadTrends(map: AiMap, dir: string = DATA_DIR): Trends {
  const read = (file: string) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  const { items: listed } = read("list.json") as { items: Listed[] };
  const { fetchedOn, eventsUntil, items: counted } = read("stars.json") as { fetchedOn: string; eventsUntil: string; items: Record<string, Counted> };
  const problems = listed.flatMap((item) => checkItem(item, counted[item.id], map));
  if (!DAY.test(fetchedOn) || !DAY.test(eventsUntil)) problems.push("stars.json: 받은 날과 견준 자료의 마지막 날이 있어야 합니다");
  if (problems.length > 0) throw new Error(`뜨는 오픈소스 자료에서 문제 ${problems.length}건을 찾았습니다.\n${problems.map((p) => `  - ${p}`).join("\n")}`);

  const first = listed.map(({ id }) => counted[id].opened!.slice(0, 7)).sort()[0];
  const months = monthsBetween(first, fetchedOn.slice(0, 7));
  const groups = GROUPS.map(({ id, name }) => ({ id, name, items: listed.filter((i) => i.group === id).map((i) => toItem(i, counted[i.id], months, map)).sort(byBurst) }));
  return { groups, months, fetchedOn, eventsUntil };
}

let cached: Trends | null = null;
/** 빌드 중에는 한 번만 읽는다 */
export function getTrends(): Trends {
  if (process.env.NODE_ENV !== "production") return loadTrends(getAiMap());
  cached ??= loadTrends(getAiMap());
  return cached;
}
