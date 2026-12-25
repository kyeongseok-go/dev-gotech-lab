/** 결과를 기계가 읽는 모양과 사람이 읽는 표로 바꾼다(순수 함수) */
import { REASONS } from "./github.mjs";
import { inspect } from "./rules.mjs";
import { pickToday, plainQueue, rank } from "./select.mjs";

const rowOf = ({ tool, changes }) => ({ id: tool.id, name: tool.name, file: `content/ai-map/${tool.file}`, verifiedAt: tool.verifiedAt, changes });

/** @param {{ rows: { tool: object, answer: object | null }[], today: string, limit: number }} input */
export function buildReport({ rows, today, limit }) {
  const plain = rows.filter(({ answer }) => !answer).map(({ tool }) => tool);
  const asked = rows.filter(({ answer }) => answer);
  const failed = asked.filter(({ answer }) => answer.state === "failed");
  const checked = asked.filter(({ answer }) => answer.state !== "failed").map(({ tool, answer }) => ({ tool, ...inspect(tool, answer, today) }));
  const changed = checked.filter((c) => c.changes.length > 0);
  const notCompared = checked.flatMap(({ tool, notCompared: list }) => list.map((n) => ({ id: tool.id, ...n })));
  return {
    checkedOn: today,
    counts: { tools: rows.length, withRepo: asked.length, checked: checked.length, failed: failed.length, changed: changed.length, withoutRepo: plain.length },
    today: pickToday({ changed, plain, today, limit }).map(rowOf),
    changed: rank(changed, today).map(rowOf),
    failed: failed.map(({ tool, answer }) => ({ id: tool.id, repo: tool.repo, reason: REASONS[answer.reason] })),
    notCompared,
    waiting: plainQueue(plain, today).map(({ tool }) => tool.id),
  };
}

/** 표 아래에 이름을 적는 한도. 모두 보려면 --json */
const MAX_NAMES = 10;
const namesOf = (list) => list.slice(0, MAX_NAMES).map((f) => f.id).join(", ") + (list.length > MAX_NAMES ? ` 외 ${list.length - MAX_NAMES}개` : "");
const cell = (/** @type {string} */ text) => text.replaceAll("|", "\\|").replace(/\s+/g, " ");
const countBy = (list, key) => [...Map.groupBy(list, (item) => item[key])].map(([name, items]) => `${name} ${items.length}개`).join(", ");

export function toText(report) {
  const { counts, today, failed, notCompared } = report;
  const compared = (what) => notCompared.filter((n) => n.what === what).length;
  const table = today.map((t) => `| ${cell(t.name)} | ${cell(t.changes.map((c) => c.text).join(" / "))} | ${t.file} | ${t.changes[0].url} |`);
  const none = failed.length > 0 ? "확인한 저장소 안에서는 다시 볼 것이 없습니다. 못 본 저장소가 남아 있습니다." : "오늘은 달라진 것이 없습니다.";
  return [
    `AI 도구 지도 다시 볼 것 (${report.checkedOn})`,
    "",
    ...(table.length > 0 ? ["| 도구 | 달라진 것 | 파일 | 원문 |", "|---|---|---|---|", ...table] : [none]),
    "",
    `- 도구 ${counts.tools}개: GitHub 저장소 ${counts.withRepo}개, 저장소 없음 ${counts.withoutRepo}개`,
    `- 저장소 ${counts.checked}개를 확인해 ${counts.changed}개에서 변화를 찾음. 표에는 ${today.length}개만 적음`,
    `- 확인하지 못한 저장소 ${counts.failed}개${failed.length > 0 ? `(${countBy(failed, "reason")}): ${namesOf(failed)}` : ""}`,
    `- 저장소는 봤지만 자동으로 견줄 수 없던 칸: 판 ${compared("release")}개, 라이선스 ${compared("license")}개 (--json 의 notCompared)`,
  ].join("\n");
}
