import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { SITE_URL } from "../../../src/lib/constants.ts";
import { linesOf, sourcesOf, storyProblems } from "../story.mjs";

const HERE = import.meta.dirname;
const ARTICLE = "**Opensky**는 24초를 [기다려요](https://example.com). 답이 없으면 실행하지 않아요.";
const story = (line, fact = {}) => ({
  schema: 1,
  source: { slug: "x", title: "제목" },
  headline: { text: "제목", quote: "답이 없으면 실행하지 않아요." },
  facts: [{ id: "wait", text: "Opensky는 24초를 기다려요.", quote: "Opensky는 24초를 기다려요.", ...fact }],
  threads: { text: [line] },
});
const problemsOf = (line, fact) => storyProblems(story(line, fact), ARTICLE);

test("근거가 원문에 있으면 굵은 글씨와 링크 기호가 달라도 통과한다", () => {
  assert.deepEqual(problemsOf({ text: "Opensky는 24초를 기다려요", from: ["wait"] }), []);
});

for (const [name, line, expected] of [
  ["근거가 없는 문장", { text: "기다려요" }, /근거가 없습니다/],
  ["없는 사실을 가리키는 문장", { text: "기다려요", from: ["nope"] }, /없는 사실/],
  ["근거와 다른 숫자", { text: "42초를 기다려요", from: ["wait"] }, /근거에 없는 숫자입니다: 42/],
  ["근거에 없는 제품 이름", { text: "Freefall은 기다려요", from: ["wait"] }, /근거에 없는 이름입니다: Freefall/],
  ["숫자가 든 안내 문장", { text: "3배 빨라요", guide: true }, /숫자나 제품 이름/],
  ["제품 이름이 든 안내 문장", { text: "Freefall은 안전해요", guide: true }, /숫자나 제품 이름/],
  ["본문 앞에 붙은 숫자", { text: "42. 앱이 기다려요", from: ["wait"] }, /근거에 없는 숫자입니다: 42/],
  ["과장하는 말", { text: "역대급으로 기다려요", from: ["wait"] }, /과장/],
  ["써 본 것처럼 쓴 말", { text: "직접 써 보니 기다려요", from: ["wait"] }, /직접 써 본/],
  ["다른 말투", { text: "앱은 기다립니다", from: ["wait"] }, /'~해요'체/],
]) test(`${name}은 막는다`, () => assert.match(problemsOf(line).join("\n"), expected));

test("원문에 없는 근거 문장은 막는다", () => {
  assert.match(problemsOf({ text: "기다려요", from: ["wait"] }, { quote: "Opensky는 24초만 기다려요." }).join("\n"), /원문에 없는 근거/);
});

/** 옛 형식의 증거 카드로 남아 있는 시험용 원본. 문장의 근거는 그대로 보고, 카드 형식만 보지 않는다. 이 원본으로는 묶음을 만들 수 없다 */
const OLD_FORM = ["apple-first-certificate-explained.json"];

test("보관한 원본 JSON 은 모두 원문과 맞고, 주소를 직접 적지 않는다", () => {
  const folder = path.join(HERE, "../stories");
  for (const file of readdirSync(folder)) {
    const raw = readFileSync(path.join(folder, file), "utf8");
    const saved = JSON.parse(raw);
    const article = readFileSync(path.join(HERE, "../../../content/blog", `${saved.source.slug}.mdx`), "utf8");
    const problems = storyProblems(saved, article);
    assert.deepEqual(OLD_FORM.includes(file) ? problems.filter((p) => !p.startsWith("증거 카드 ")) : problems, [], file);
    assert.doesNotMatch(raw, /https?:\/\//, file);
    assert.ok(!raw.includes(new URL(SITE_URL).host), file);
  }
});

test("근거 표에는 나가는 문장이 빠짐없이 들어간다", () => {
  const saved = JSON.parse(readFileSync(path.join(HERE, "../stories/skydive-computer-use-explained.json"), "utf8"));
  const { lines } = sourcesOf(saved, "https://example.com/blog/x");
  assert.equal(lines.length, ["instagram", "threads", "naver", "youtube"].flatMap((c) => linesOf(saved[c])).length);
  assert.ok(lines.every((l) => l.guide || l.quotes.every((q) => q.quote)));
});
