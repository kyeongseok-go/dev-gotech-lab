/** 명령 전체. 가짜 gh 를 PATH 앞에 두어 네트워크 없이 끝값과 글을 본다 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const CHECK = path.join(import.meta.dirname, "check.mjs");
const DAY = "2026-12-23";
const tool = (id, repo, over = {}) => ({ id, name: `도구 ${id}`, license: "MIT", latest: { label: "v1.0.0", date: DAY }, verifiedAt: DAY, links: { site: `https://${id}.example/`, docs: null, repo }, sources: [{ title: "문서", url: `https://${id}.example/docs` }], ...over });
const live = (name, tag = "v1.0.0") => {
  const release = { tagName: tag, publishedAt: "2026-12-24T00:00:00Z", isPrerelease: false, isDraft: false };
  return { nameWithOwner: name, isArchived: false, licenseInfo: { spdxId: "MIT" }, latestRelease: release, releases: { nodes: [release, { ...release, tagName: "v1.0.0" }] }, refs: { nodes: [] }, defaultBranchRef: { target: { committedDate: new Date().toISOString(), l0: { nodes: [] }, l1: { nodes: [] }, l2: { nodes: [] } } } };
};

function run({ tools, gh, args = [] }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-map-refresh-"));
  const data = path.join(dir, "data");
  fs.mkdirSync(data);
  if (tools) fs.writeFileSync(path.join(data, "coding.json"), JSON.stringify({ field: "coding", tools }));
  fs.writeFileSync(path.join(dir, "gh"), gh.answer ? `#!/bin/sh\ncat <<'END'\n${JSON.stringify(gh.answer)}\nEND\nexit ${gh.exit ?? 0}\n` : `#!/bin/sh\necho '${gh.stderr}' >&2\nexit 1\n`, { mode: 0o755 });
  const done = spawnSync(process.execPath, [CHECK, "--dir", data, ...args], { encoding: "utf8", env: { ...process.env, PATH: `${dir}:${process.env.PATH}` } });
  const after = tools && fs.readFileSync(path.join(data, "coding.json"), "utf8");
  fs.rmSync(dir, { recursive: true });
  assert.equal(after ?? null, tools ? JSON.stringify({ field: "coding", tools }) : null, "자료 파일은 고치지 않는다");
  return done;
}
const two = [tool("a", "https://github.com/o/a"), tool("b", "https://github.com/o/b"), tool("c", null)];

test("모두 확인하면 끝값 0, 달라진 도구를 표에 적는다", () => {
  const { status, stdout } = run({ tools: two, gh: { answer: { data: { r0: live("o/a", "v2.0.0"), r1: live("o/b") } } } });
  assert.equal(status, 0);
  assert.match(stdout, /도구 a.*v1\.0\.0.*v2\.0\.0.*coding\.json.*https:\/\/github\.com\/o\/a\/releases/);
  assert.match(stdout, /확인하지 못한 저장소 0개/);
});

test("없는 저장소는 변화로 맨 위에 적는다", () => {
  const { status, stdout } = run({ tools: two, gh: { answer: { data: { r0: live("o/a", "v2.0.0"), r1: null }, errors: [{ type: "NOT_FOUND", path: ["r1"] }] }, exit: 1 }, args: ["--json"] });
  const out = JSON.parse(stdout);
  assert.equal(status, 0);
  assert.deepEqual(out.today.slice(0, 2).map((t) => [t.id, t.changes[0].type]), [["b", "missing"], ["a", "release-major"]]);
});

test("네트워크나 한도로 못 물으면 끝값 2 이고 변화 없음이라고 하지 않는다", () => {
  for (const [stderr, reason] of [["error connecting to api.github.com", /연결/], ["API rate limit exceeded", /한도/]]) {
    const { status, stdout } = run({ tools: two, gh: { stderr } });
    assert.equal(status, 2);
    assert.match(stdout, /확인하지 못한 저장소 2개/);
    assert.match(stdout, reason);
    assert.doesNotMatch(stdout, /달라진 것이 없/);
  }
  const out = JSON.parse(run({ tools: two, gh: { stderr: "x" }, args: ["--json"] }).stdout);
  assert.deepEqual([out.counts.checked, out.counts.failed, out.failed.map((f) => f.id)], [0, 2, ["a", "b"]]);
});

test("자료가 없거나 선택지가 틀리면 끝값 1", () => {
  const gh = { answer: { data: {} } };
  assert.equal(run({ gh }).status, 1);
  assert.equal(run({ tools: two, gh, args: ["--limit", "0"] }).status, 1);
  assert.equal(run({ tools: two, gh, args: ["--limti", "3"] }).status, 1);
  assert.equal(run({ tools: [{ id: "a" }], gh }).status, 1);
});
