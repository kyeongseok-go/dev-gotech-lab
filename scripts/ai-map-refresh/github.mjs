/** GitHub 에 여러 저장소를 묶어 묻는다. gh 로그인을 쓰고, 로그인 이름이나 토큰은 읽지도 적지도 않는다 */
import { execFile } from "node:child_process";

const BATCH = 20;
const TIMEOUT_MS = 60_000;
const REPO = /^[\w.-]+\/[\w.-]+$/;
const LICENSE_FILES = ["LICENSE", "LICENSE.md", "LICENSE.txt"];
/** 다음 묶음도 똑같이 실패할 까닭. 더 묻지 않는다 */
const STOPS = new Set(["limit", "auth", "network", "no-gh"]);
export const REASONS = {
  limit: "GitHub 사용 한도를 넘음", auth: "gh 로그인이 필요함", network: "GitHub에 연결하지 못함", "no-gh": "gh 명령이 없음",
  server: "GitHub가 답하지 못함", partial: "답의 일부가 빠짐",
};

const FIELDS = `nameWithOwner isArchived licenseInfo { spdxId }
  latestRelease { tagName publishedAt isPrerelease }
  releases(first: 30, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { tagName publishedAt isPrerelease isDraft } }
  refs(refPrefix: "refs/tags/", first: 20, orderBy: { field: TAG_COMMIT_DATE, direction: DESC }) { nodes { name } }
  defaultBranchRef { target { ... on Commit { committedDate ${LICENSE_FILES.map((file, i) => `l${i}: history(first: 1, path: "${file}") { nodes { committedDate } }`).join(" ")} } } }`;

const tagsField = (/** @type {string} */ text) => `refs(refPrefix: "refs/tags/", query: ${JSON.stringify(text)}, first: 100, orderBy: { field: TAG_COMMIT_DATE, direction: DESC }) { nodes { name } }`;

/** @typedef {{ key: string, repo: string, fields: string, read: (node: any) => any }} Ask 저장소 하나에 묻는 것과 답을 읽는 법 */
const queryOf = (/** @type {Ask[]} */ asks) =>
  `{ ${asks.map(({ repo, fields }, i) => { const [owner, name] = repo.split("/"); return `r${i}: repository(owner: "${owner}", name: "${name}") { ${fields} }`; }).join("\n")} }`;

const releaseOf = (r) => ({ tag: r.tagName, publishedAt: r.publishedAt, isPrerelease: r.isPrerelease });
function repoOf(node) {
  const commit = node.defaultBranchRef?.target;
  const spdx = node.licenseInfo?.spdxId;
  return {
    name: node.nameWithOwner, isArchived: node.isArchived, license: spdx && spdx !== "NOASSERTION" ? spdx : null,
    licenseFileAt: LICENSE_FILES.flatMap((_, i) => commit?.[`l${i}`]?.nodes ?? []).map((n) => n.committedDate).sort().at(-1) ?? null,
    committedAt: commit?.committedDate ?? null,
    releases: node.releases.nodes.filter((r) => !r.isDraft).map(releaseOf), latest: node.latestRelease && releaseOf(node.latestRelease), tags: node.refs.nodes.map((n) => n.name),
  };
}

/** 저장소 하나의 답. 칸 하나라도 오류가 있으면 확인한 것으로 치지 않는다 */
function readAnswer(ask, key, { data, errors = [] }) {
  const own = errors.filter((e) => e.path?.[0] === key);
  if (own.some((e) => e.type === "NOT_FOUND" && e.path.length === 1)) return { state: "missing" };
  if (own.length > 0 || !data[key]) return { state: "failed", reason: "partial" };
  return { state: "found", repo: ask.read(data[key]) };
}

/** gh 의 실패를 까닭으로 나눈다. 글 자체는 밖으로 내보내지 않는다 */
export function classify({ code, killed, stderr = "" }) {
  if (code === "ENOENT") return "no-gh";
  if (/rate limit|HTTP 429/i.test(stderr)) return "limit";
  if (/auth login|HTTP 401|GH_TOKEN/i.test(stderr)) return "auth";
  if (killed || /HTTP 5\d\d|timeout|something went wrong/i.test(stderr)) return "server";
  return "network";
}

/** gh 는 일부만 실패해도 끝값이 1 이다. 답이 있으면 답을 쓴다 */
export const callGh = (/** @type {string} */ query) =>
  new Promise((resolve) => {
    execFile("gh", ["api", "graphql", "-f", `query=${query}`], { maxBuffer: 1 << 26, timeout: TIMEOUT_MS }, (error, stdout, stderr) => {
      let body = null;
      try {
        body = JSON.parse(stdout);
      } catch {
        // 답이 JSON 이 아니면 아래에서 실패로 다룬다
      }
      if (body?.errors?.some((e) => /RATE_LIMIT/.test(e.type))) resolve({ failure: "limit" });
      else if (body?.data) resolve(body);
      else resolve({ failure: error ? classify({ code: error.code, killed: error.killed, stderr }) : "server" });
    });
  });

async function askBatch(asks, call) {
  const body = await call(queryOf(asks));
  if (!body.failure) return { rows: asks.map((ask, i) => [ask.key, readAnswer(ask, `r${i}`, body)]), stop: null };
  const failed = asks.map(({ key }) => [key, { state: "failed", reason: body.failure }]);
  if (STOPS.has(body.failure)) return { rows: failed, stop: body.failure };
  if (asks.length === 1) return { rows: failed, stop: null };
  const half = Math.ceil(asks.length / 2);
  return askList([asks.slice(0, half), asks.slice(half)], call);
}

async function askList(batches, call) {
  const rows = [];
  let stop = null;
  for (const batch of batches) {
    if (stop) {
      rows.push(...batch.map(({ key }) => [key, { state: "failed", reason: stop }]));
      continue;
    }
    const result = await askBatch(batch, call);
    rows.push(...result.rows);
    stop = result.stop;
  }
  return { rows, stop };
}

async function ask(/** @type {Ask[]} */ asks, call) {
  const wrong = asks.filter(({ repo }) => !REPO.test(repo));
  if (wrong.length > 0) throw new Error(`저장소 이름이 이상합니다: ${wrong.map(({ repo }) => repo).join(", ")}`);
  const batches = Array.from({ length: Math.ceil(asks.length / BATCH) }, (_, i) => asks.slice(i * BATCH, (i + 1) * BATCH));
  return new Map((await askList(batches, call)).rows);
}

/** 저장소 이름(소문자)별 답. 이름은 대소문자를 가리지 않고 한 번만 묻는다 */
export const askAll = (/** @type {string[]} */ repos, call = callGh) => ask([...new Set(repos.map((r) => r.toLowerCase()))].map((repo) => ({ key: repo, repo, fields: FIELDS, read: repoOf })), call);

/** 이름에 text 가 든 최근 태그. 답의 repo 칸에 태그 이름 목록이 온다 */
export const askTags = (/** @type {{ key: string, repo: string, text: string }[]} */ list, call = callGh) =>
  ask(list.map(({ key, repo, text }) => ({ key, repo, fields: tagsField(text), read: (node) => node.refs.nodes.map((n) => n.name) })), call);
