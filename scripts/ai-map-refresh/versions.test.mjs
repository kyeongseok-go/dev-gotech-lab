/** 판 번호 읽기와 견주기. node --test scripts/ai-map-refresh/*.test.mjs */
import assert from "node:assert/strict";
import { test } from "node:test";
import { compare, findNewer, readTag, readVersions } from "./versions.mjs";

const release = (tag, publishedAt = "2026-12-24T00:00:00Z", over = {}) => ({ tag, publishedAt, isPrerelease: false, ...over });
const newer = (label, releases, over = {}) => findNewer({ label, date: "2026-12-20", releases, latest: releases[0] ?? null, tags: [], ...over });
const texts = (label) => readVersions(label).map((v) => v.text);

test("문장 속 판 번호를 적힌 순서대로 읽고, 달과 날은 판으로 읽지 않는다", () => {
  assert.deepEqual(texts("v2.6.7. v2.6.0(12-17)에서 데스크톱 앱을 바꿈"), ["2.6.7", "2.6.0"]);
  assert.deepEqual(texts("CLI 2.11.0, 데스크톱 1.8.0. 12월 22일 모델 추가"), ["2.11.0", "1.8.0"]);
  assert.deepEqual(texts("2026-07-28 규격"), ["2026-07-28"]);
  assert.deepEqual(texts("최근 커밋"), []);
});

test("태그에서 꾸러미 이름과 판을 나누고 앞의 v 는 무시한다", () => {
  assert.deepEqual([readTag("v1.2.0").series, readTag("1.2.0").series], ["", ""]);
  assert.equal(readTag("rust-v0.180.0").series, "rust-");
  assert.equal(readTag("@mastra/core@1.91.0").series, "@mastra/core@");
  assert.equal(readTag("agent-skills-18e8440f8e9eebe072fe1617bf19af957e942a97"), null);
});

test("시험판은 정식판보다 앞이고, 뒤에 0이 빠진 판은 같다", () => {
  const cmp = (a, b) => Math.sign(compare(readVersions(a)[0], readVersions(b)[0]));
  assert.equal(cmp("0.4.0-alpha.1", "0.4.0-rc.5"), -1);
  assert.equal(cmp("1.0.1rc1", "1.0.1"), -1);
  assert.equal(cmp("4.1", "4.1.0"), 0);
  assert.equal(cmp("1.9.0", "1.10.0"), -1);
  assert.equal(cmp("2025-11-25", "2026-07-28"), -1);
});

test("같은 꾸러미의 더 높은 정식판만 새 판으로 본다", () => {
  const list = [release("sdk-v9.0.0"), release("v0.31.1-beta.1", undefined, { isPrerelease: true }), release("v0.31.0"), release("v0.30.2")];
  const found = newer("v0.30.2. 11월 11일 1.0 미리보기", list);
  assert.deepEqual([found.status, found.tag, found.level], ["newer", "v0.31.0", "minor"]);
  assert.equal(newer("v0.31.0", list).status, "same");
});

test("큰 판올림, 작은 판올림, 고친 판을 나눈다", () => {
  const level = (from, to) => newer(from, [release(to), release(from)]).level;
  assert.deepEqual([level("1.9.0", "2.0.0"), level("1.9.0", "1.10.0"), level("1.9.0", "1.9.1"), level("1.113.3.0", "1.113.3.1")], ["major", "minor", "patch", "patch"]);
  // 해를 판 번호로 쓰면 해가 바뀐 것이 큰 판올림은 아니다
  assert.equal(level("v2026.12.18", "v2027.1.2"), "minor");
});

test("유지보수판이나 다른 꾸러미의 판이 나와도 새 판이 아니다", () => {
  assert.equal(newer("5.0.12. 4.x 유지보수판은 4.1.20", [release("4.1.21"), release("5.0.12"), release("4.1.20")]).status, "same");
  assert.equal(newer("1.3.6", [release("checkpoint==4.4.3"), release("1.3.6")]).status, "same");
});

test("번호를 다시 매긴 저장소에서 먼저 나온 높은 번호는 새 판이 아니다", () => {
  const old = release("v0.180.0", "2026-01-31T00:00:00Z");
  assert.equal(newer("CLI 0.1.27", [release("v0.1.27", "2026-12-17T00:00:00Z"), old]).status, "same");
  assert.equal(newer("CLI 0.1.20", [old]).status, "unknown");
});

test("문장 뒤쪽의 다른 제품 판이 같은 번호여도 새 판을 놓치지 않는다", () => {
  const found = newer("v0.32.2 (기반 라이브러리 MLX는 v0.33.0)", [release("v0.33.0"), release("v0.32.2")]);
  assert.equal(found.tag, "v0.33.0");
});

test("한 저장소의 두 꾸러미를 함께 적었으면 둘 다 본다", () => {
  const found = newer("CLI 2.11.0, 데스크톱 1.8.0", [release("desk@1.8.0"), release("cli@2.12.0"), release("cli@2.11.0")]);
  assert.equal(found.tag, "cli@2.12.0");
});

test("여러 꾸러미가 같은 번호를 쓰면 자료의 날짜에 나온 꾸러미만 본다", () => {
  const list = [release("web-v2026.11.5", "2026-12-17T20:02:48Z"), release("desktop-v2026.11.2", "2026-12-17T21:42:55Z"), release("web-v2026.11.2", "2026-12-09T02:19:53Z")];
  assert.equal(newer("데스크톱 2026.11.2", list, { date: "2026-12-17" }).status, "same");
  // 날짜가 맞는 꾸러미가 없으면 가리지 않는다
  assert.equal(newer("데스크톱 2026.11.2", list, { date: "2026-12-18" }).tag, "web-v2026.11.5");
});

test("시험판을 적은 자료는 시험판끼리도 견준다", () => {
  const pre = { isPrerelease: true };
  assert.equal(newer("v0.4.0-alpha.1", [release("dsh-v0.4.0-beta.1", undefined, pre), release("dsh-v0.4.0-alpha.1", undefined, pre)], { latest: null }).tag, "dsh-v0.4.0-beta.1");
});

test("자료의 판이 목록에서 밀려났으면 대표 배포와 견준다", () => {
  const latest = release("rust-v0.181.0");
  assert.equal(newer("CLI 0.180.0", [release("rust-v0.182.0-alpha.1", undefined, { isPrerelease: true })], { latest }).tag, "rust-v0.181.0");
});

test("배포가 없으면 태그로 견준다", () => {
  assert.equal(newer("1.0.0", [], { tags: ["v1.1.0", "v1.0.0", "v0.8.7"] }).tag, "v1.1.0");
  assert.equal(newer("1.0.0", [], { tags: ["v1.0.0", "v0.8.7"] }).status, "same");
});

test("견줄 판이 없으면 같다고 하지 않고, 자료 날짜보다 한참 뒤의 배포가 있으면 알린다", () => {
  assert.equal(newer("최근 커밋", []).status, "unknown");
  assert.equal(newer("7.1.18", [release("@ai-sdk/vue@3.0.353")]).status, "unknown");
  assert.equal(newer("7.1.18", [release("@ai-sdk/vue@3.0.353", "2027-02-01T00:00:00Z")]).status, "later");
  assert.equal(newer("가중치 공개", [release("v1.0.0", "2027-02-01T00:00:00Z")]).status, "later");
});
