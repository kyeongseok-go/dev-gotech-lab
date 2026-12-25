/**
 * AI 도구 지도 — 자료 검사와 거르기(브라우저 없이 도는 단위 검사).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { explorerData, pickViews } from "../src/lib/ai-map/explorer";
import { FIELDS } from "../src/lib/ai-map/fields";
import { loadMap } from "../src/lib/ai-map/load";
import { unpackMap } from "../src/lib/ai-map/pack";
import { EMPTY_QUERY, matchTool, parseQuery, toSearch } from "../src/lib/ai-map/query";
import { byRecent, limitOf, picksForHome, relatedPosts } from "../src/lib/ai-map/select";
import { briefsOf, checkedRange } from "../src/lib/ai-map/view";
import { expect, test } from "./support/fixtures";

const tool = (id: string, over: Record<string, unknown> = {}) => ({
  id, name: `도구 ${id}`, maker: "만든 곳", kind: "app", oneLine: "한 줄", useWhen: "이럴 때", avoidWhen: "저럴 때",
  price: { tier: "free", note: "무료" }, license: null, released: null, latest: { label: "1.0", date: "2026-12-01" }, korea: null, also: [],
  links: { site: "https://example.com/", docs: null, repo: null }, sources: [{ title: "문서", url: "https://example.com/docs" }], claim: null, verifiedAt: "2026-12-23", ...over,
});
const field = (id: string, tools: object[], picks: object[] = []) => ({ field: id, summary: "요약", picks, tools });

/** 임시 폴더에 자료를 놓고 읽는다 */
function load(files?: Record<string, unknown>) {
  if (!files) return loadMap();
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

  test("AI가 아닌 유용한 도구는 마지막 분야에 모여 있고, '유용한 도구'로 찾으면 모두 나온다", () => {
    const map = loadMap();
    const useful = map.fields.at(-1)!;
    expect(useful).toMatchObject({ id: "useful", name: "AI 아닌 유용한 도구" });
    expect(useful.tools.length).toBeGreaterThanOrEqual(12);
    expect(useful.tools.length).toBeLessThanOrEqual(18);
    const found = map.fields.flatMap(briefsOf).filter((t) => matchTool(t, { ...EMPTY_QUERY, q: "유용한 도구" }, map.checkedOn));
    expect(found.map((t) => t.id)).toEqual(useful.tools.map((t) => t.id));
    // 무료판을 일에 쓸 수 없는 도구는 목록에서 바로 보인다
    for (const id of ["orbstack", "tailscale"]) expect(found.find((t) => t.id === id)?.limits, id).toEqual(["commercial"]);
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
    ["조건 문장이 있는데 비어 있는 사용 조건 칸", { "coding.json": field("coding", [tool("a", { avoidWhen: "연매출이 큰 회사가 쓸 때" })]) }, /a.*terms/],
    ["모르는 사용 조건", { "coding.json": field("coding", [tool("a", { terms: { limits: ["maybe"], note: "x" } })]) }, /a.*maybe/],
    ["종류가 없는 사용 조건", { "coding.json": field("coding", [tool("a", { terms: { limits: [], note: "x" } })]) }, /a.*limits/],
    ["글자가 아닌 별명", { "coding.json": field("coding", [tool("a", { aliases: ["가", 1] })]) }, /a.*aliases/],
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

  test("확인한 날이 서로 다르면 기간으로 적어, 오래된 자료가 모두 최신처럼 보이지 않게 한다", () => {
    const { checkedFrom, checkedOn } = load({ "coding.json": field("coding", [tool("a", { verifiedAt: "2026-12-23" }), tool("b", { verifiedAt: "2027-01-10" })]) });
    expect([checkedFrom, checkedOn]).toEqual(["2026-12-23", "2027-01-10"]);
    expect(checkedRange(checkedFrom, checkedOn)).toBe("2026.12.23~2027.01.10 확인");
    expect(checkedRange(checkedOn, checkedOn)).toBe("2027.01.10 확인");
  });

  test("라이선스가 섞인 도구는 오픈소스로 세지 않는다", () => {
    const mixed = load({ "coding.json": field("coding", [tool("a", { license: "Python판만 MIT", terms: null }), tool("b", { license: "MIT OR Apache-2.0" })]) });
    expect(briefsOf(mixed.fields[0]).map((t) => [t.id, t.isOpen])).toEqual([["a", false], ["b", true]]);
  });

  test("비상업, 상업 이용 조건, 한국 제외를 자료의 사용 조건 칸에서 읽는다", () => {
    const all = loadMap().fields.flatMap(briefsOf);
    const limitsOf = (id: string) => all.find((t) => t.id === id)?.limits;
    expect(limitsOf("minimax-h3")).toEqual(["korea", "commercial"]);
    // 세 모델 가운데 Wonder 만 한국에서 못 쓴다. 전체를 못 쓰는 것처럼 적지 않는다
    expect(limitsOf("muse-wonder")).toEqual(["korea-part"]);
    // 같은 매출 조건이면 어느 도구든 같은 표시가 붙는다
    for (const id of ["fish-audio-drama", "ace-music", "ltx", "mistral-5-nano", "ideogram", "n8n", "dify", "kimi"]) expect(limitsOf(id), id).toEqual(["commercial"]);
    expect(limitsOf("qwen-image")).toEqual(["noncommercial"]);
    expect(limitsOf("suno")).toEqual(["commercial"]);
    expect(limitsOf("typecast")).toEqual(["commercial"]);
    // 제외 지역에 한국이 "없다"는 문장은 조건이 아니다
    expect(limitsOf("openai-skydive")).toEqual([]);
    // 비상업 라이선스는 오픈소스로 세지 않는다
    expect(all.find((t) => t.id === "kmmlu-pro")).toMatchObject({ limits: ["noncommercial"], isOpen: false });
    for (const t of all) expect(Boolean(t.limitNote), t.id).toBe(t.limits.length > 0);
  });

  test("이름, 만든 곳, 설명, 분야 이름을 대소문자와 띄어쓰기 상관없이 찾는다", () => {
    expect(found({ q: "OLDTOOL" })).toEqual(["old"]);
    expect(found({ q: "코딩에이전트" })).toHaveLength(3);
    expect(found({ q: "없는말" })).toEqual([]);
  });

  test("사람들이 부르는 이름과 하려는 일로도 찾는다", () => {
    const all = loadMap().fields.flatMap(briefsOf);
    const ids = (q: string) => all.filter((t) => matchTool(t, { ...EMPTY_QUERY, q }, map.checkedOn)).map((t) => t.id);
    for (const [q, id] of [["매포콕", "mattpocock-skills"], ["매트 포콕", "mattpocock-skills"], ["보이스 스튜디오", "voicestudio"], ["voice-studio", "voicestudio"], ["지스택", "gstack"], ["피스택", "pstack"], ["poteto", "pstack"]]) {
      expect(ids(q), q).toEqual([id]);
    }
    const skills = all.filter((t) => t.field === "skills").map((t) => t.id);
    expect(ids("깃허브 스킬")).toEqual(expect.arrayContaining(skills));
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

  test("벤치마크 순위표를 근거로 든 추천에는 그 벤치마크가 못 재는 것이 따라붙는다", () => {
    const site = load();
    const all = site.fields.flatMap((f) => f.picks.map((p) => ({ f, p })));
    const coding = all.find(({ f, p }) => f.id === "model" && p.source.includes("tbench.ai"))!;
    expect(limitOf(site, coding.f, coding.p.source)).toMatchObject({ id: "terminal-bench", misses: expect.stringMatching(/작은 차이/) });
    // 같은 사이트의 다른 문서는 벤치마크가 아니다
    expect(limitOf(site, coding.f, "https://huggingface.co/deepseek-ai/DeepSeek")).toBeNull();
  });

  test("관련 글은 공개된 것만 잇는다", () => {
    expect(relatedPosts("assistant", [])).toEqual([]);
    expect(relatedPosts("assistant", [{ slug: "pickle-ai-agent-explained", title: "피클" }])).toEqual([{ href: "/blog/pickle-ai-agent-explained", title: "피클", tools: ["pickle"] }]);
  });
});

test.describe("AI 도구 지도를 브라우저로 보내는 모양", () => {
  const map = loadMap();
  const sent = explorerData(map);

  test("줄여 보낸 자료를 펴면 도구와 고르는 법이 하나도 빠지지 않고 원래와 같다", () => {
    // 실제로 오가는 것은 JSON 이다
    const { fields, tools } = unpackMap((JSON.parse(JSON.stringify(sent)) as typeof sent).fields);
    expect(tools).toEqual(map.fields.flatMap(briefsOf));
    expect(fields).toEqual(map.fields.map((f) => ({ id: f.id, name: f.name, intent: f.intent, summary: f.summary, picks: pickViews(map, f) })));
  });

  test("빈 값과 분야 페이지에만 쓰는 설명은 보내지 않는다", () => {
    const text = JSON.stringify(sent);
    const tools = map.fields.flatMap((f) => f.tools);
    for (const t of tools) expect(text.includes(JSON.stringify(t.useWhen)), t.id).toBe(false);
    expect(text).not.toMatch(/[:,[]null[,\]}]/);
    // 도구 하나에 평균 260바이트를 넘으면 자세한 설명이 섞였거나 모양이 풀린 것이다
    expect(Buffer.byteLength(JSON.stringify(sent.fields.map((f) => f.tools))) / tools.length).toBeLessThan(260);
  });
});
