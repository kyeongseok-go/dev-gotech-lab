/**
 * 카드 이야기 구성 규칙 — 화면 없이 순수 함수만 검사한다.
 * 핵심 약속: 장에 나오는 숫자와 문장은 모두 카드 데이터에 있는 것이고, 답할 내용이 없으면 장이 없다.
 */
import { expect, test } from "@playwright/test";
import { buildStory, findFlow, type Figure } from "../src/components/card-news/story";
import { comparableAmounts, findNumbers, koreanValue, parseAmount } from "../src/components/card-news/numbers";
import { cleanText, summaryBody, toCardView, type CardNewsItem } from "../src/lib/card-news";
import { cards } from "./support/site";

const base: CardNewsItem = {
  id: 1,
  slug: "x",
  title: "위젯 2 공개",
  summary: "Acme가 위젯 2를 공개했다고 오늘 블로그에서 밝혔다. 빌드 시간이 35% 줄었다.",
  content: "",
  category: "dev",
  image_url: null,
  external_link: "https://acme.dev/w2",
  tags: ["Acme"],
  created_at: "2026-12-23",
  span: "",
};
const story = (patch: Partial<CardNewsItem> = {}) => buildStory(toCardView({ ...base, ...patch }));
const keys = (patch: Partial<CardNewsItem> = {}) => story(patch).map((s) => s.key);
const figure = (patch: Partial<CardNewsItem>) => story(patch).find((s) => s.key === "numbers")?.figure;

test("새 필드가 있으면 왜 중요한지와 비교 막대가 나온다", () => {
  const patch = {
    why: "빌드를 기다리는 시간이 줄어든다.",
    comparison: { label: "빌드 시간", items: [{ name: "위젯 1", value: "100초" }, { name: "위젯 2", value: "65초" }] },
  };
  expect(keys(patch)).toEqual(["what", "why", "more", "numbers", "source"]);
  expect(figure(patch)).toEqual({
    kind: "bars",
    caption: "빌드 시간",
    rows: [{ name: "위젯 1", value: "100초", ratio: 1 }, { name: "위젯 2", value: "65초", ratio: 0.65 }],
  });
});

test("단위가 다른 비교는 막대로 그리지 않고, 따로 저장한 숫자로 넘어간다", () => {
  const comparison = { label: "섞인 단위", items: [{ name: "가", value: "3배" }, { name: "나", value: "40%" }] };
  expect(figure({ comparison, key_numbers: [{ value: "3배", label: "처리 속도" }] })).toMatchObject({ kind: "numbers" });
});

test("내용이 모자라면 장이 줄고, 왜 중요한지는 지어내지 않는다", () => {
  expect(keys({ summary: "위젯 2 공개" })).toEqual(["what", "source"]);
  expect(keys()).not.toContain("why");
});

test("줄어든 비율과 차지하는 비율을 구분한다", () => {
  expect(figure({})).toMatchObject({ kind: "shares", rows: [{ value: "35%", percent: 35, cut: true }] });
  expect(findNumbers(["대기업 중 80%가 시험했지만 실제 배포는 12%에 그쳤다."]).map((f) => [f.value, f.kind])).toEqual([["80%", "share"], ["12%", "plain"]]);
  expect(findNumbers(["정확도가 10% 향상됐다."])[0].kind).toBe("plain");
});

test("제품 이름·버전·날짜·지난 시점의 숫자는 뽑지 않는다", () => {
  const text = ["GPT-5.6과 Qwen 3.8 27B, GB300 NVL72를 2026년 1분기에 공개했다.", "I posted it 2 weeks ago with v1.1.0."];
  expect(findNumbers(text)).toEqual([]);
});

test("화살표로 적힌 순서만 흐름 도판이 된다", () => {
  expect(findFlow("이슈 → 명세 → 구현 → PR 까지 자동화.")).toEqual({ kind: "flow", steps: ["이슈", "명세", "구현", "PR"], changed: false });
  expect(findFlow("적용일을 2026.8.2 → 2027.12.2 로 바꿨다.")).toEqual({ kind: "flow", steps: ["2026.8.2", "2027.12.2"], changed: true });
  expect(findFlow("화살표가 없는 문장이다.")).toBeNull();
});

test("Hacker News 메타 문구는 본문이 아니라 반응 숫자로 나온다", () => {
  const summary = "Article URL: https://a.dev/x Comments URL: https://news.ycombinator.com/item?id=1 Points: 160 # Comments: 122";
  expect(summaryBody("제목", summary)).toBe("");
  const slides = story({ summary });
  expect(slides[0].text).toBe(base.title);
  expect(slides.map((s) => s.key)).toEqual(["what", "numbers", "source"]);
  const route = slides[2].figure as Extract<Figure, { kind: "route" }>;
  expect(route.steps.map((s) => s.name)).toEqual(["acme.dev", "Hacker News", "GoTechy"]);
});

test("요점이 있으면 요약 나머지를 슬라이드에서 되풀이하지 않는다", () => {
  const summary = "Acme가 위젯 2를 공개했다고 오늘 블로그에서 밝혔다. 두 번째 문장이다. 세 번째 문장이다.";
  expect(keys({ summary })).toContain("more");
  expect(keys({ summary, points: ["하나다.", "둘이다.", "셋이다."] })).toEqual(["what", "source"]);
  // 넘길 장이 둘은 남으면 위 문단과 겹치는 첫 장도 뺀다
  expect(keys({ summary, why: "빌드가 짧아진다.", points: ["하나다.", "둘이다.", "셋이다."] })).toEqual(["why", "source"]);
});

test("영어 원문에서 온 숫자는 둘레 낱말만 우리말로 바꾼다", () => {
  expect(["more than 7,000", "3 points", "up to 20%", "about $5", "12 percent", "$2.50", "1.2 million", "about 40cm", "~15 months", "14-day", "24h", "5,311 tokens", "above 80%", "3x", "2-3x", "30 seconds", "12 authors", "1,507 tasks", "10억 USD"].map(koreanValue)).toEqual([
    "7,000 넘게", "3점", "최대 20%", "약 $5", "12%", "$2.50", "1.2 million", "약 40cm", "약 15개월", "14일", "24시간", "5,311토큰", "80% 넘게", "3배", "2-3배", "30초", "12명", "1,507개", "10억 달러",
  ]);
  // 토큰이라고 적혀 있을 때만 토큰이라고 쓴다
  expect(["$0.10/million", "$1.50/1M", "$15.00/MTok"].map(koreanValue)).toEqual(["100만당 $0.10", "100만당 $1.50", "100만 토큰당 $15.00"]);
  // 횟수인지 배수인지 갈리는 말과 이름에 붙은 글자는 그대로 둔다
  expect(["2.5 times", "163 tok/s", "770B", "1.56TB"].map(koreanValue)).toEqual(["2.5 times", "163 tok/s", "770B", "1.56TB"]);
});

test("단위 환산은 막대 길이에만 쓰고 같은 단위일 때만 견준다", () => {
  expect(parseAmount("3억 달러")).toEqual({ n: 3e8, unit: "달러" });
  expect(comparableAmounts(["$5", "$2.50"])).toEqual([5, 2.5]);
  expect(comparableAmounts(["5%", "3배"])).toBeNull();
  expect(comparableAmounts(["1~2점", "3점"])).toBeNull();
});

test("모든 카드: 2장 이상이고, 도판의 숫자는 그 카드 데이터에 있는 표기 그대로다", () => {
  for (const item of cards) {
    const slides = buildStory(toCardView(item));
    expect(slides.length, `#${item.id}`).toBeGreaterThanOrEqual(2);
    expect(slides.length).toBeLessThanOrEqual(5);
    expect(slides[0].text, `#${item.id}`).toBeTruthy();
    const raw = cleanText([item.title, item.summary, item.content, item.why, JSON.stringify([item.key_numbers, item.comparison])].join(" "));
    const fig = slides.find((s) => s.key === "numbers")?.figure;
    if (!fig) continue;
    const values = fig.kind === "multiple" ? [fig.row.value] : "rows" in fig ? fig.rows.map((r) => r.value) : [];
    for (const v of values) expect(raw, `#${item.id} ${v}`).toContain(v.replace(/^(?:최대|약|100만당|100만 토큰당) | 넘게$|(?<=억) 달러$/g, "").replace(/(?<=\d)(?:점|%|초|분|시간|일|주|개월|년|행|개|토큰|센트|명|배)$/, ""));
  }
});
