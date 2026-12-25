/** 자료와 GitHub 답을 견주는 규칙, 오늘 볼 것을 고르는 규칙 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect, licenseState } from "./rules.mjs";
import { pickToday } from "./select.mjs";

const TODAY = "2027-01-10";
const tool = (over = {}) => ({
  id: "a", name: "도구", license: "MIT", latest: { label: "v1.0.0", date: "2026-12-20" }, verifiedAt: "2026-12-23", oneLine: "한 줄",
  links: { site: null, docs: null, repo: "https://github.com/o/a" }, file: "coding.json", repo: "o/a", ...over,
});
const repo = (over = {}) => ({
  name: "o/a", isArchived: false, license: "MIT", licenseFileAt: "2025-01-01T00:00:00Z", committedAt: "2027-01-09T00:00:00Z", tags: [],
  releases: [{ tag: "v1.0.0", publishedAt: "2026-12-20T00:00:00Z", isPrerelease: false }], latest: { tag: "v1.0.0", publishedAt: "2026-12-20T00:00:00Z", isPrerelease: false }, ...over,
});
const types = (t, r) => inspect(t, r, TODAY).changes.map((c) => c.type);

test("달라진 것이 없으면 아무것도 알리지 않는다", () => {
  assert.deepEqual(inspect(tool(), { state: "found", repo: repo() }, TODAY), { changes: [], notCompared: [] });
});

test("없어진 저장소, 옮긴 저장소, 보관된 저장소를 알린다", () => {
  assert.deepEqual(types(tool(), { state: "missing" }), ["missing"]);
  assert.deepEqual(types(tool(), { state: "found", repo: repo({ name: "new/a" }) }), ["moved"]);
  assert.deepEqual(types(tool({ repo: "O/A" }), { state: "found", repo: repo() }), []);
  assert.deepEqual(types(tool(), { state: "found", repo: repo({ isArchived: true }) }), ["archived"]);
  assert.deepEqual(types(tool({ avoidWhen: "저장소가 보관돼 더 고치지 않는다" }), { state: "found", repo: repo({ isArchived: true }) }), []);
});

test("마지막 커밋이 반년 넘었으면 알리고, 자료가 그 날짜를 이미 적었으면 넘어간다", () => {
  const old = { state: "found", repo: repo({ committedAt: "2026-04-20T01:00:00Z" }) };
  assert.deepEqual(types(tool(), old), ["stale"]);
  const known = tool({ latest: { label: "마지막 커밋", date: "2026-04-20" } });
  assert.deepEqual(types(known, { state: "found", repo: { ...old.repo, releases: [], latest: null } }), []);
});

test("라이선스 이름이 다르면 알리고, 여럿을 적은 자료는 하나라도 맞으면 같다", () => {
  const state = (license, over) => licenseState(tool({ license }), repo(over));
  assert.equal(state("MIT", { license: "Apache-2.0" }), "changed");
  assert.equal(state("AGPL-3.0", { license: "GPL-3.0" }), "changed");
  assert.equal(state("MIT OR Apache-2.0", { license: "Apache-2.0" }), "same");
  assert.equal(state("Driver는 MIT, Spaces는 FSL-1.1-MIT", {}), "same");
  assert.equal(state("AGPL-3.0-only", { license: "AGPL-3.0" }), "same");
});

test("GitHub가 라이선스를 못 읽으면 같다고 하지 않고, 확인한 뒤 파일이 바뀌었으면 알린다", () => {
  const other = { license: null };
  assert.equal(licenseState(tool(), repo(other)), "unknown");
  assert.equal(licenseState(tool(), repo({ ...other, licenseFileAt: "2026-12-30T00:00:00Z" })), "file-changed");
  assert.equal(licenseState(tool({ license: null }), repo()), "unknown");
  assert.equal(licenseState(tool({ license: null }), repo({ licenseFileAt: "2026-12-30T00:00:00Z" })), "file-changed");
  assert.deepEqual(inspect(tool(), { state: "found", repo: repo(other) }, TODAY).notCompared.map((n) => n.what), ["license"]);
});

test("새 판은 원문 주소와 함께 알리고, 폴더만 가리키는 자료는 저장소 전체의 판·라이선스와 견주지 않는다", () => {
  const releases = [{ tag: "v2.0.0", publishedAt: "2027-01-02T20:00:00Z", isPrerelease: false }, ...repo().releases];
  const [change] = inspect(tool(), { state: "found", repo: repo({ releases }) }, TODAY).changes;
  assert.deepEqual([change.type, change.url], ["release-major", "https://github.com/o/a/releases/tag/v2.0.0"]);
  assert.match(change.text, /v1\.0\.0.*v2\.0\.0.*2027-01-02/);
  const folder = tool({ links: { repo: "https://github.com/o/a/tree/main/part" }, isFolder: true });
  assert.deepEqual(inspect(folder, { state: "found", repo: repo({ releases, license: "Apache-2.0" }) }, TODAY).notCompared.map((n) => n.what), ["license", "release"]);
});

const changed = (id, type, verifiedAt = "2027-01-09") => ({ tool: tool({ id, verifiedAt }), changes: [{ type, text: type, url: "https://github.com/o/a" }] });
const plain = (id, verifiedAt) => tool({ id, verifiedAt, repo: null });
const ids = (rows) => rows.map((r) => r.tool.id);

test("중요한 순서로 놓고, 오래 못 본 작은 변화는 조금씩 앞으로 온다", () => {
  const list = [changed("patch", "release-patch"), changed("old-patch", "release-patch", "2026-12-01"), changed("minor", "release-minor"), changed("license", "license"), changed("gone", "missing")];
  assert.deepEqual(ids(pickToday({ changed: list, plain: [], today: TODAY, limit: 4 })), ["gone", "license", "old-patch", "minor"]);
});

test("변화가 많아도 저장소가 없는 도구의 자리를 남기고, 오래된 것부터 넣는다", () => {
  const list = Array.from({ length: 20 }, (_, i) => changed(`c${i}`, "release-minor"));
  const rows = pickToday({ changed: list, plain: [plain("new", "2027-01-08"), plain("b", "2026-12-24"), plain("a", "2026-12-23")], today: TODAY, limit: 10 });
  assert.equal(rows.length, 10);
  assert.deepEqual(ids(rows).slice(-2), ["a", "b"]);
});

test("없어진 저장소 같은 큰일은 저장소 없는 도구의 자리까지 쓴다", () => {
  const list = Array.from({ length: 12 }, (_, i) => changed(`c${i}`, "missing"));
  assert.ok(pickToday({ changed: list, plain: [plain("a", "2026-01-01")], today: TODAY, limit: 10 }).every((r) => r.changes[0].type === "missing"));
});
