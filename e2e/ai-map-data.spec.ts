/**
 * AI 도구 지도 — 자료 검사와 거르기(브라우저 없이 도는 단위 검사).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FIELDS } from "../src/lib/ai-map/fields";
import { loadMap } from "../src/lib/ai-map/load";
import { EMPTY_QUERY, matchTool, parseQuery, toSearch } from "../src/lib/ai-map/query";
import { byRecent, picksForHome, relatedPosts } from "../src/lib/ai-map/select";
import { briefsOf } from "../src/lib/ai-map/view";
import { expect, test } from "./support/fixtures";

const tool = (id: string, over: Record<string, unknown> = {}) => ({
  id, name: `도구 ${id}`, maker: "만든 곳", kind: "app", oneLine: "한 줄", useWhen: "이럴 때", avoidWhen: "저럴 때",
  price: { tier: "free", note: "무료" }, license: null, released: null, latest: { label: "1.0", date: "2026-12-01" }, korea: null, also: [],
  links: { site: "https://example.com/", docs: null, repo: null }, sources: [{ title: "문서", url: "https://example.com/docs" }], claim: null, verifiedAt: "2026-12-23", ...over,
});
const field = (id: string, tools: object[], picks: object[] = []) => ({ field: id, summary: "요약", picks, tools });

/** 임시 폴더에 자료를 놓고 읽는다 */
function load(files: Record<string, unknown>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-map-"));
  for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), typeof data === "string" ? data : JSON.stringify(data));
  return loadMap(dir);
}

test.describe("AI 도구 지도 자료", () => {
  test("저장소의 자료가 모두 검사를 통과하고, 파일마다 분야가 하나씩 나온다", () => {
    const files = fs.readdirSync("content/ai-map").filter((f) => f.endsWith(".json"));
    const map = loadMap();
    expect(map.fields.map((f) => `${f.id}.json`).sort()).toEqual(files.sort());
    expect(map.fields.map((f) => f.id)).toEqual(FIELDS.map((f) => f.id).filter((id) => files.includes(`${id}.json`)));
  });

  test("파일을 더하면 코드를 고치지 않아도 분야가 늘어난다", () => {
    expect(load({ "coding.json": field("coding", [tool("a")]) }).fields).toHaveLength(1);
    const two = load({ "video.json": field("video", [tool("b")]), "coding.json": field("coding", [tool("a", { also: ["video", "image"] })]) });
    expect(two.fields.map((f) => f.name)).toEqual(["코딩 에이전트", "영상·광고 제작"]);
    // 아직 자료가 없는 분야로 가는 연결은 뺀다
    expect(two.fields[0].tools[0].also).toEqual(["video"]);
  });

  const broken: [string, Record<string, unknown>, RegExp][] = [
    ["깨진 JSON", { "coding.json": "{" }, /coding\.json.*JSON/],
    ["모르는 분야", { "zzz.json": field("zzz", [tool("a")]) }, /zzz.*fields\.ts/],
    ["파일 이름과 다른 분야", { "video.json": field("coding", [tool("a")]) }, /파일 이름/],
    ["http 주소", { "coding.json": field("coding", [tool("a", { links: { site: "http://example.com", docs: null, repo: null } })]) }, /a.*https/],
    ["스크립트 주소", { "coding.json": field("coding", [tool("a", { sources: [{ title: "x", url: "javascript:alert(1)" }] })]) }, /a.*https/],
    ["모르는 가격 등급", { "coding.json": field("coding", [tool("a", { price: { tier: "cheap", note: "x" } })]) }, /a.*price\.tier/],
    ["없는 날짜", { "coding.json": field("coding", [tool("a", { verifiedAt: "2026-13-45" })]) }, /a.*verifiedAt/],
    ["없는 도구를 가리키는 고르는 법", { "coding.json": field("coding", [tool("a")], [{ situation: "x", pick: "없음", why: "y", alternative: null, source: "https://example.com" }]) }, /없음/],
    ["겹친 id", { "coding.json": field("coding", [tool("a")]), "video.json": field("video", [tool("a")]) }, /a.*겹/],
    ["재는 것이 빠진 벤치마크", { "benchmark.json": field("benchmark", [tool("a", { kind: "benchmark" })]) }, /measures/],
  ];
  for (const [name, files, message] of broken) {
    test(`틀린 자료는 한국어 메시지로 멈춘다: ${name}`, () => {
      expect(() => load(files)).toThrow(message);
      expect(() => load(files)).toThrow(/AI 도구 지도 자료/);
    });
  }
});

test.describe("AI 도구 지도 거르기", () => {
  const map = load({
    "coding.json": field("coding", [
      tool("old", { latest: { label: "0.9", date: "2026-01-01" }, license: "MIT", name: "Old Tool" }),
      tool("none", { latest: null, price: { tier: "unknown", note: "확인 못 함" }, korea: "한국어 지원" }),
      tool("new", { latest: { label: "2.0", date: "2026-12-20" }, price: { tier: "paid", note: "월 20달러" } }),
    ], [{ situation: "x", pick: "new", why: "y", alternative: "old", source: "https://example.com" }]),
  });
  const briefs = briefsOf(map.fields[0]);
  const found = (over: Partial<typeof EMPTY_QUERY>) => briefs.filter((t) => matchTool(t, { ...EMPTY_QUERY, ...over }, map.checkedOn)).map((t) => t.id);

  test("최근에 바뀐 순서로 놓고 날짜가 없으면 뒤로 보낸다", () => {
    expect(byRecent(map.fields[0].tools).map((t) => t.id)).toEqual(["new", "old", "none"]);
    expect(briefs.map((t) => t.id)).toEqual(["new", "old", "none"]);
  });

  test("가격을 모르는 도구는 무료 거르기에 나오지 않는다", () => {
    expect(found({ free: true })).toEqual(["old"]);
    expect(found({ open: true })).toEqual(["old"]);
    expect(found({ korea: true })).toEqual(["none"]);
    expect(found({ recent: true })).toEqual(["new"]);
    expect(found({ free: true, recent: true })).toEqual([]);
  });

  test("이름, 만든 곳, 설명, 분야 이름을 대소문자와 띄어쓰기 상관없이 찾는다", () => {
    expect(found({ q: "OLDTOOL" })).toEqual(["old"]);
    expect(found({ q: "코딩에이전트" })).toHaveLength(3);
    expect(found({ q: "없는말" })).toEqual([]);
  });

  test("고른 상태가 주소로 갔다가 그대로 돌아온다", () => {
    const query = { ...EMPTY_QUERY, field: "coding", tool: "new", q: "a&b 한글", free: true, recent: true };
    expect(parseQuery(toSearch(query))).toEqual(query);
    expect(toSearch(EMPTY_QUERY)).toBe("");
    expect(parseQuery("?free=0&field=<script>")).toEqual(EMPTY_QUERY);
  });

  test("홈에는 고르는 법에 나온 도구부터 정해진 수만 싣는다", () => {
    expect(picksForHome(map.fields[0], 2).map((t) => t.id)).toEqual(["new", "old"]);
    expect(picksForHome(map.fields[0], 9)).toHaveLength(3);
  });

  test("관련 글은 공개된 것만 잇는다", () => {
    expect(relatedPosts("assistant", [])).toEqual([]);
    expect(relatedPosts("assistant", [{ slug: "pickle-ai-agent-explained", title: "피클" }])).toEqual([{ href: "/blog/pickle-ai-agent-explained", title: "피클", tools: ["pickle"] }]);
  });
});
