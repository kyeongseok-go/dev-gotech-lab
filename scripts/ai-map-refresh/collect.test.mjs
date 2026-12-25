/** 저장소를 묻고, 자료의 판이 목록에서 밀려난 도구만 태그 이름으로 다시 묻는 순서 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { collect } from "./collect.mjs";
import { inspect } from "./rules.mjs";

const TODAY = "2026-12-25";
const tool = (label, repo = "o/a") => ({ id: "a", name: "도구", license: "MIT", latest: { label, date: "2026-12-22" }, verifiedAt: "2026-12-23", links: { repo: `https://github.com/${repo}` }, file: "x.json", repo });
const vue = { tagName: "@ai-sdk/vue@3.0.353", publishedAt: "2026-12-23T00:00:00Z", isPrerelease: false, isDraft: false };
const node = { nameWithOwner: "o/a", isArchived: false, licenseInfo: { spdxId: "MIT" }, latestRelease: vue, releases: { nodes: [vue] }, refs: { nodes: [] }, defaultBranchRef: { target: { committedDate: "2026-12-24T00:00:00Z", l0: { nodes: [] }, l1: { nodes: [] }, l2: { nodes: [] } } } };
const refs = (...names) => ({ data: { r0: { refs: { nodes: names.map((name) => ({ name })) } } } });
/** 질문을 차례대로 적어 두고 준비한 답을 돌려준다 */
function calls(...answers) {
  const asked = [];
  return { asked, call: async (query) => { asked.push(query); return answers[asked.length - 1]; } };
}

test("목록에서 밀려난 판은 같은 꾸러미의 태그를 찾아 견준다", async () => {
  const { asked, call } = calls({ data: { r0: node } }, refs("@ai-sdk/long@7.1.18", "ai@7.1.18"), refs("@ai-sdk/openai@9.0.0", "ai@7.2.0-beta.1", "ai@7.1.20", "ai@7.1.19", "ai@7.1.18"));
  const [{ answer }] = await collect([tool("7.1.18. 7.0은 6월 25일 공개")], call);
  assert.equal(asked.length, 3);
  assert.match(asked[1], /query: "7\.1\.18"/);
  assert.match(asked[2], /query: "ai@"/);
  const [change] = inspect(tool("7.1.18"), answer, TODAY).changes;
  assert.deepEqual([change.type, change.url], ["release-patch", "https://github.com/o/a/releases/tag/ai%407.1.20"]);
});

test("견줄 수 있거나 판 번호가 없는 도구는 다시 묻지 않는다", async () => {
  for (const label of ["3.0.353", "최근 커밋"]) {
    const { asked, call } = calls({ data: { r0: node } });
    await collect([tool(label), { ...tool("x"), repo: null }], call);
    assert.equal(asked.length, 1, label);
  }
});

test("그 판의 태그가 없으면 견줄 수 없음으로 남긴다", async () => {
  const { asked, call } = calls({ data: { r0: node } }, refs("v17.1.180"));
  const [{ answer }] = await collect([tool("7.1.18")], call);
  assert.equal(asked.length, 2);
  assert.deepEqual(inspect(tool("7.1.18"), answer, TODAY).notCompared.map((n) => n.what), ["release"]);
});

test("다시 묻다가 실패하면 확인하지 못한 저장소로 센다", async () => {
  for (const answers of [[{ failure: "limit" }], [refs("ai@7.1.18"), { failure: "network" }]]) {
    const { call } = calls({ data: { r0: node } }, ...answers);
    assert.equal((await collect([tool("7.1.18")], call))[0].answer.state, "failed");
  }
});
