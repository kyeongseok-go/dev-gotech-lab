/** GitHub 에 묻는 부분. 실제 요청은 하지 않고 답을 흉내 낸다 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { askAll, classify } from "./github.mjs";

const node = (name) => ({ nameWithOwner: name, isArchived: false, licenseInfo: { spdxId: "MIT" }, latestRelease: null, releases: { nodes: [] }, refs: { nodes: [] }, defaultBranchRef: { target: { committedDate: "2026-12-24T00:00:00Z", l0: { nodes: [] }, l1: { nodes: [{ committedDate: "2026-01-01T00:00:00Z" }] }, l2: { nodes: [] } } } });
/** 질문에 든 저장소를 차례대로 뽑는다 */
const asked = (query) => [...query.matchAll(/(r\d+): repository\(owner: "([^"]+)", name: "([^"]+)"/g)].map(([, key, owner, name]) => [key, `${owner}/${name}`]);
const answer = (query) => ({ data: Object.fromEntries(asked(query).map(([key, name]) => [key, node(name)])) });
const names = Array.from({ length: 45 }, (_, i) => `o/r${i}`);

test("여러 저장소를 묶어 묻고 같은 저장소는 한 번만 묻는다", async () => {
  const sizes = [];
  const found = await askAll([...names, "o/r0", "O/R0"], async (query) => { sizes.push(asked(query).length); return answer(query); });
  assert.deepEqual([sizes, found.size], [[20, 20, 5], 45]);
  assert.deepEqual([found.get("o/r3").state, found.get("o/r3").repo.licenseFileAt], ["found", "2026-01-01T00:00:00Z"]);
});

test("없는 저장소와 답을 못 받은 저장소를 나눈다", async () => {
  const found = await askAll(["o/a", "o/b", "o/c", "o/d"], async (query) => {
    const { data } = answer(query);
    return { data: { ...data, r1: null, r2: null, r3: null }, errors: [{ type: "NOT_FOUND", path: ["r1"] }, { type: "FORBIDDEN", path: ["r2"] }] };
  });
  assert.deepEqual([...found.values()].map((v) => v.state), ["found", "missing", "failed", "failed"]);
});

test("일부 칸만 실패한 답도 확인한 것으로 치지 않는다", async () => {
  const found = await askAll(["o/a"], async (query) => ({ ...answer(query), errors: [{ type: "SERVICE_UNAVAILABLE", path: ["r0", "releases"] }] }));
  assert.equal(found.get("o/a").state, "failed");
});

test("사용 한도나 연결 끊김이면 더 묻지 않고 남은 저장소를 모두 확인 못 함으로 둔다", async () => {
  for (const kind of ["limit", "auth", "network"]) {
    let calls = 0;
    const found = await askAll(names, async (query) => (++calls === 1 ? answer(query) : { failure: kind }));
    const states = [...found.values()].map((v) => v.state);
    assert.deepEqual([calls, states.filter((s) => s === "found").length, states.filter((s) => s === "failed").length], [2, 20, 25], kind);
  }
});

test("서버가 버거워하면 묶음을 반으로 나눠 다시 묻는다", async () => {
  const found = await askAll(names.slice(0, 8), async (query) => (asked(query).length > 2 || query.includes('"r5"') ? { failure: "server" } : answer(query)));
  assert.deepEqual([...found].filter(([, v]) => v.state === "failed").map(([name]) => name), ["o/r5"]);
});

test("gh 의 실패 글을 까닭으로 나눈다", () => {
  assert.equal(classify({ stderr: "gh: API rate limit exceeded (HTTP 403)" }), "limit");
  assert.equal(classify({ stderr: "You have exceeded a secondary rate limit" }), "limit");
  assert.equal(classify({ stderr: "To get started with GitHub CLI, please run: gh auth login" }), "auth");
  assert.equal(classify({ stderr: "gh: HTTP 502" }), "server");
  assert.equal(classify({ killed: true, stderr: "" }), "server");
  assert.equal(classify({ stderr: "error connecting to api.github.com" }), "network");
  assert.equal(classify({ code: "ENOENT" }), "no-gh");
});

test("저장소 이름이 이상하면 질문에 넣지 않는다", async () => {
  await assert.rejects(askAll(['o/a") { x }'], async () => ({})), /저장소 이름/);
});
