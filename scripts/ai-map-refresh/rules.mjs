/** 자료의 도구 하나와 GitHub 답을 견주는 규칙(순수 함수) */
import { findNewer } from "./versions.mjs";

/** 마지막 커밋이 이보다 오래됐으면 알린다 */
const STALE_DAYS = 180;
const DAY_MS = 86_400_000;

/** 자료의 확인한 날(verifiedAt)은 한국 날짜, 판의 날짜(latest.date)는 GitHub 가 보여 주는 UTC 날짜다 */
export const dayOf = (/** @type {string | Date} */ at) => new Date(at).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const utcDay = (/** @type {string} */ at) => at.slice(0, 10);
export const daysBetween = (/** @type {string} */ from, /** @type {string} */ to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

const licenseNames = (/** @type {string} */ text) => (text.match(/[A-Za-z0-9][\w.+-]*/g) ?? []).map((t) => t.toLowerCase().replace(/-(only|or-later)$/, ""));

/**
 * same 같다 / changed 이름이 다르다 / file-changed 이름은 견줄 수 없지만 확인한 날 뒤에 파일이 바뀌었다 / unknown 견줄 수 없다.
 * GitHub 는 조항을 덧붙인 라이선스를 읽지 못한다(NOASSERTION). 그것만으로 달라졌다고 하면 날마다 잘못 울린다.
 */
export function licenseState(tool, repo) {
  if (tool.license && repo.license) return licenseNames(tool.license).includes(repo.license.toLowerCase()) ? "same" : "changed";
  return repo.licenseFileAt && dayOf(repo.licenseFileAt) > tool.verifiedAt ? "file-changed" : "unknown";
}

function licenseResult(tool, repo, url) {
  const state = licenseState(tool, repo);
  if (state === "changed") return { change: { type: "license", text: `라이선스 ${tool.license} → ${repo.license}`, url } };
  if (state === "file-changed") return { change: { type: "license-file", text: `라이선스 파일이 ${dayOf(repo.licenseFileAt)}에 바뀜(자료: ${tool.license ?? "비어 있음"}, GitHub: ${repo.license ?? "읽지 못함"})`, url } };
  if (state === "same") return {};
  return { skip: tool.license ? "GitHub가 라이선스를 읽지 못함" : "자료의 라이선스 칸이 비어 있음" };
}

export const compareTool = (tool, repo) =>
  findNewer({ label: tool.latest.label, date: tool.latest.date ?? tool.verifiedAt, releases: repo.releases, latest: repo.latest, tags: repo.tags, olderTags: repo.olderTags });

function releaseResult(tool, repo, url) {
  if (!tool.latest) return { skip: "자료에 최신 판이 없음" };
  const result = compareTool(tool, repo);
  if (result.status === "same") return {};
  if (result.status === "unknown") return { skip: "자료의 판과 이어지는 배포를 찾지 못함" };
  const on = result.publishedAt ? `(${utcDay(result.publishedAt)})` : "";
  const link = `${url}/releases/tag/${encodeURIComponent(result.tag)}`;
  if (result.status === "later") return { change: { type: "release-later", text: `자료의 판은 못 찾았고 그 뒤에 ${result.tag}${on} 배포`, url: link } };
  return { change: { type: `release-${result.level}`, text: `판 ${tool.latest.label.includes(`v${result.from}`) ? "v" : ""}${result.from} → ${result.tag}${on}`, url: link } };
}

/** 저장소 상태(옮김, 보관, 오래된 커밋). 자료가 이미 적은 사실은 다시 알리지 않는다 */
function stateChanges(tool, repo, url, today) {
  const changes = [];
  if (repo.name.toLowerCase() !== tool.repo.toLowerCase()) changes.push({ type: "moved", text: `저장소 이동 ${tool.repo} → ${repo.name}`, url });
  if (repo.isArchived && !/보관|archived/i.test(JSON.stringify(tool))) changes.push({ type: "archived", text: "저장소가 보관됨(더 고치지 않음)", url });
  const committed = repo.committedAt && utcDay(repo.committedAt);
  if (committed && !repo.isArchived && daysBetween(committed, today) > STALE_DAYS && tool.latest?.date !== committed) changes.push({ type: "stale", text: `마지막 커밋이 ${committed}`, url: `${url}/commits` });
  return changes;
}

/**
 * @param {object} tool load.mjs 가 읽은 도구
 * @param {{ state: "missing" } | { state: "found", repo: object }} answer
 * @returns {{ changes: { type: string, text: string, url: string }[], notCompared: { what: string, reason: string }[] }}
 */
export function inspect(tool, answer, today) {
  if (answer.state === "missing") return { changes: [{ type: "missing", text: "저장소가 없어졌거나 비공개가 됨", url: `https://github.com/${tool.repo}` }], notCompared: [] };
  const { repo } = answer;
  const url = `https://github.com/${repo.name}`;
  const folder = { skip: "저장소 안의 폴더라 저장소 전체와 견주지 않음" };
  const results = [["license", tool.isFolder ? folder : licenseResult(tool, repo, url)], ["release", tool.isFolder ? folder : releaseResult(tool, repo, url)]];
  return {
    changes: [...stateChanges(tool, repo, url, today), ...results.flatMap(([, r]) => (r.change ? [r.change] : []))],
    notCompared: results.flatMap(([what, r]) => (r.skip ? [{ what, reason: r.skip }] : [])),
  };
}
