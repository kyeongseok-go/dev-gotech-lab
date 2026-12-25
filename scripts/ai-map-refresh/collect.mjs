/** 도구마다 GitHub 답을 붙인다 */
import { askAll, askTags, callGh } from "./github.mjs";
import { compareTool } from "./rules.mjs";
import { compare, readTag, readVersions } from "./versions.mjs";

/** 자료의 판과 같은 번호의 태그가 여럿이면 이름이 가장 짧은 꾸러미를 본체로 본다(ai@ 와 @ai-sdk/vue@) */
function mainSeries(names, version) {
  const same = names.flatMap((name) => readTag(name) ?? []).filter((t) => compare(t.version, version) === 0);
  return same.map((t) => t.series).sort((a, b) => a.length - b.length)[0] ?? null;
}

/**
 * 꾸러미 수십 개를 함께 내는 저장소에서는 자료의 판이 최근 배포 목록에서 금방 밀려난다.
 * 그런 도구만 두 번 더 묻는다: 자료의 판이 적힌 태그 → 그 꾸러미의 최근 태그.
 */
async function withOlderTags(rows, call) {
  const lost = rows.filter(({ tool, answer }) => answer?.state === "found" && !tool.isFolder && tool.latest && readVersions(tool.latest.label).length > 0 && compareTool(tool, answer.repo).status === "unknown");
  if (lost.length === 0) return rows;
  const versionOf = ({ tool }) => readVersions(tool.latest.label)[0];
  const exact = await askTags(lost.map((row) => ({ key: row.tool.id, repo: row.tool.repo, text: versionOf(row).text })), call);
  const series = lost.flatMap((row) => {
    const answer = exact.get(row.tool.id);
    const name = answer.state === "found" ? mainSeries(answer.repo, versionOf(row)) : null;
    return name === null ? [] : [{ key: row.tool.id, repo: row.tool.repo, text: name }];
  });
  const recent = series.length > 0 ? await askTags(series, call) : new Map();
  return rows.map((row) => {
    const answers = [exact.get(row.tool.id), recent.get(row.tool.id)].filter(Boolean);
    const failed = answers.find((a) => a.state !== "found");
    if (answers.length === 0) return row;
    return { ...row, answer: failed ? { state: "failed", reason: failed.reason ?? "partial" } : { ...row.answer, repo: { ...row.answer.repo, olderTags: answers.flatMap((a) => a.repo) } } };
  });
}

/** @returns {Promise<{ tool: object, answer: object | null }[]>} 저장소가 없는 도구의 answer 는 null */
export async function collect(/** @type {object[]} */ tools, call = callGh) {
  const answers = await askAll(tools.flatMap((t) => (t.repo ? [t.repo] : [])), call);
  return withOlderTags(tools.map((tool) => ({ tool, answer: tool.repo ? answers.get(tool.repo.toLowerCase()) : null })), call);
}
