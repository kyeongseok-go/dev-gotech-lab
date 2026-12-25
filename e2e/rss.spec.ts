/** RSS 본문 전체 싣기 — 진짜 XML·HTML 파서로 읽어 화면의 글과 견준다 */
import fs from "node:fs";
import path from "node:path";
import { createElement as h, Fragment } from "react";
import { toFeedHtml } from "../src/lib/feed-html";
import { clipScene } from "../src/lib/shorts-clips";
import { TIME_CAVEAT } from "../src/lib/shorts-time";
import { SCENES, trialRows } from "../src/lib/skill-effect";
import { expect, test } from "./support/fixtures";
import { blogs, draftBlogs, PRODUCTION_ORIGIN } from "./support/site";

/** 이보다 크면 본문을 싣는 글 수를 줄여야 한다. 캐시 응답 비용이 크기에 비례한다 */
const MAX_FEED_BYTES = 1024 * 1024;
const POST_URL = `${PRODUCTION_ORIGIN}/blog/sample`;
const EXPLAINER = "skydive-computer-use-explained";
const BAKEOFF = "cinetic-vs-hyperframes-shorts";
const SKILL_EFFECT = "do-agent-skills-help-explained";

const linkOf = (slug: string) => `${PRODUCTION_ORIGIN}/blog/${slug}`;
const squash = (text: string) => text.replace(/\s+/g, "");

/** 원문 MDX 의 코드 블록 글자. 화면이 아니라 원문과 견줘야 줄바꿈이 사라진 것을 알 수 있다 */
function codeBlocksInSource(slug: string): string[] {
  const dir = path.resolve(__dirname, "../content/blog");
  const source = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), "utf8")).find((s) => new RegExp(`^slug:\\s*["']?${slug}["']?\\s*$`, "m").test(s));
  if (!source) throw new Error(`${slug} 원문을 찾지 못했습니다`);
  return [...source.matchAll(/^(`{3,})[^\n]*\n([\s\S]*?)\n\1[ \t]*$/gm)].map((m) => m[2]);
}

test.describe("본문 HTML 변환", () => {
  const convert = (node: Parameters<typeof toFeedHtml>[0]) => toFeedHtml(node, POST_URL);

  test("class·style·이벤트 속성을 버리고 글자는 이스케이프한다", () => {
    const node = h("p", { className: "a", style: { color: "red" }, onClick: () => {}, id: "x" }, "a < b && ", h("span", { "data-line": "" }, "c]]>d"));
    expect(convert(node)).toBe("<p>a &lt; b &amp;&amp; c]]&gt;d</p>");
  });

  test("코드 블록의 빈 줄에 화면용으로 채운 공백은 되돌린다", () => {
    const line = (text: string) => h("span", { "data-line": "" }, text);
    expect(convert(h("pre", null, h("code", null, line("a"), "\n", line(" "), "\n", line("  b"))))).toBe("<pre><code>a\n\n  b</code></pre>");
  });

  test("상대 주소와 글 안 이동을 절대 주소로 바꾼다", () => {
    expect(convert(h(Fragment, null, h("a", { href: "/blog/b?x=1&y=2" }, "글"), h("a", { href: "#끝" }, "끝"), h("img", { src: "/static/a.png", alt: '큰 "그림"' }))))
      .toBe(`<a href="${PRODUCTION_ORIGIN}/blog/b?x=1&amp;y=2">글</a><a href="${POST_URL}#%EB%81%9D">끝</a><img src="${PRODUCTION_ORIGIN}/static/a.png" alt="큰 &quot;그림&quot;">`);
  });

  test("표의 칸 병합은 남긴다", () => {
    expect(convert(h("td", { colSpan: 2, style: { textAlign: "left" } }, "a"))).toBe('<td colspan="2">a</td>');
  });

  test("체크리스트는 글자로 남긴다", () => {
    expect(convert(h("li", null, h("input", { type: "checkbox", checked: true, disabled: true }), " 끝"))).toBe("<li>☑ 끝</li>");
    expect(convert(h("li", null, h("input", { type: "checkbox", disabled: true }), " 아직"))).toBe("<li>☐ 아직</li>");
  });

  test("처리 방법을 모르는 태그, 위험한 주소, 직접 넣은 HTML 은 오류로 멈춘다", () => {
    expect(() => convert(h("script", null, "alert(1)"))).toThrow(/script/);
    expect(() => convert(h("video", { src: "/a.mp4" }))).toThrow(/video/);
    expect(() => convert(h("a", { href: "javascript:alert(1)" }, "x"))).toThrow(/javascript/);
    expect(() => convert(h("p", { dangerouslySetInnerHTML: { __html: "<b>x</b>" } }))).toThrow(/dangerouslySetInnerHTML/);
  });
});

test("피드: 공개 글마다 본문 전체가 있고, 초안·상대 주소·꾸밈 속성은 없다", async ({ page, request }) => {
  const xml = await (await request.get("/rss.xml")).text();
  expect(Buffer.byteLength(xml)).toBeLessThan(MAX_FEED_BYTES);
  for (const draft of draftBlogs) {
    expect(xml).not.toContain(`<link>${linkOf(draft.slug)}</link>`);
    expect(xml).not.toContain(draft.title);
  }

  const pages = await Promise.all(blogs.map(async (b) => ({ slug: b.slug, html: await (await request.get(`/blog/${b.slug}`)).text() })));
  const parsed = await page.evaluate(({ xml, pages }) => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const bodyOf = (item: Element) => item.getElementsByTagNameNS("http://purl.org/rss/1.0/modules/content/", "encoded")[0]?.textContent ?? null;
    const items = [...doc.querySelectorAll("channel > item")].map((item) => {
      const html = bodyOf(item);
      const body = new DOMParser().parseFromString(html ?? "", "text/html").body;
      const elements = [...body.querySelectorAll("*")];
      return {
        link: item.querySelector("link")?.textContent ?? "",
        description: item.querySelector("description")?.textContent ?? "",
        html,
        text: body.textContent ?? "",
        code: [...body.querySelectorAll("pre")].map((pre) => pre.textContent ?? ""),
        tables: [...body.querySelectorAll("table")].map((table) => [...table.rows].map((row) => [...row.cells].map((cell) => cell.textContent ?? ""))),
        steps: [...body.querySelectorAll("ol > li")].map((li) => li.textContent ?? "").filter((t) => t.includes("오가는 것: ")),
        notes: [...body.querySelectorAll("p")].filter((p) => p.textContent?.includes("만져 보는 도판")).map((p) => p.querySelector("a")?.getAttribute("href")),
        tags: [...new Set(elements.map((el) => el.localName))],
        attributes: [...new Set(elements.flatMap((el) => el.getAttributeNames()))],
        images: [...body.querySelectorAll("img")].map((img) => img.getAttribute("src")),
        urls: elements.flatMap((el) => [el.getAttribute("href"), el.getAttribute("src")]).filter((u) => u !== null),
      };
    });
    // 화면 본문의 문단. 도판은 피드에서 안내로 바뀌므로 글, 표, Callout, 흐름도 설명을 본다
    const onSite = pages.map(({ slug, html }) => {
      const root = new DOMParser().parseFromString(html, "text/html").querySelector(".lab-prose");
      // 영상은 피드에서 정지 그림(포스터)으로 바뀐다
      const images = [...(root?.querySelectorAll(".lab-fig img, video[poster]") ?? [])].map((el) => el.getAttribute("poster") ?? el.getAttribute("src") ?? "");
      root?.querySelectorAll(".lab-fig").forEach((el) => el.remove());
      return { slug, images, blocks: [...(root?.querySelectorAll(":scope > :is(h2,h3,h4,p,ul,ol,blockquote,aside,div:has(> table)), details.flow-step > div > p:first-child") ?? [])].map((el) => el.textContent ?? "") };
    });
    return { error: doc.querySelector("parsererror")?.textContent ?? null, items, onSite };
  }, { xml, pages });

  expect(parsed.error).toBeNull();
  for (const post of blogs) {
    const item = parsed.items.find((i) => i.link === linkOf(post.slug));
    expect(item?.html?.length ?? 0, `${post.slug} 본문 길이`).toBeGreaterThan(0);
    if (!item) continue;
    if (post.description) expect(item.description).toBe(post.description);

    const { blocks = [], images = [] } = parsed.onSite.find((p) => p.slug === post.slug) ?? {};
    expect(item.images, `${post.slug} 이미지`).toEqual(images.map((src) => new URL(src, PRODUCTION_ORIGIN).href));
    expect(blocks.length, `${post.slug} 화면 문단`).toBeGreaterThan(0);
    const text = squash(item.text).replace(/[☐☑]/g, "");
    expect(blocks.filter((b) => !text.includes(squash(b))), `${post.slug} 에서 빠진 문단`).toEqual([]);
    expect(item.code, `${post.slug} 코드 블록`).toEqual(codeBlocksInSource(post.slug));
    expect(item.urls.filter((u) => !/^(https?:\/\/|mailto:)/.test(u)), `${post.slug} 상대 주소`).toEqual([]);
    expect(item.attributes.filter((a) => !["href", "src", "alt", "title", "width", "height", "start", "colspan", "rowspan"].includes(a)), `${post.slug} 속성`).toEqual([]);
    expect(item.tags.filter((t) => ["script", "style", "svg", "button", "input", "span"].includes(t)), `${post.slug} 태그`).toEqual([]);
  }

  const cards = parsed.items.filter((i) => i.link.includes("/card-news/"));
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.every((c) => c.html === null && /^(요약|원문 발췌): /.test(c.description)), "카드뉴스는 짧은 요약이나 발췌만").toBe(true);

  const explainer = parsed.items.find((i) => i.link === linkOf(EXPLAINER));
  expect(explainer?.notes, "만져 보는 도판 4개는 안내와 원문 링크로").toEqual(Array(4).fill(linkOf(EXPLAINER)));
  expect(explainer?.steps, "흐름도 아홉 단계는 글로").toHaveLength(9);
  expect(explainer?.steps[0]).toContain("말로 하면 먼저 글자로 바꾸는 과정");

  // 영상 도판은 두 편의 정지 그림과 장면 설명, 시간 도판은 화면과 같은 숫자의 표로
  const bakeoff = parsed.items.find((i) => i.link === linkOf(BAKEOFF));
  for (const { clips } of [clipScene("color"), clipScene("code")]) {
    expect(bakeoff?.images).toEqual(expect.arrayContaining(clips.map(({ src }) => `${PRODUCTION_ORIGIN}${src}.webp`)));
    expect(bakeoff?.tables.some((rows) => clips.every(({ alt }) => rows.flat().includes(alt))), "장면 설명").toBe(true);
  }
  const times = bakeoff?.tables.find((rows) => rows.at(-1)?.[0] === "합계");
  expect(times?.at(-1)).toEqual(["합계", "약 72분", "약 54분", "약 73분"]);
  expect(times?.find(([stage]) => stage === "전체 렌더")).toEqual(["전체 렌더", "42분", "8분", "12분"]);
  expect(bakeoff?.text).toContain(TIME_CAVEAT);

  // 스킬 실험 막대는 모든 조건의 표로, 막힌 자리는 글로
  const skill = parsed.items.find((i) => i.link === linkOf(SKILL_EFFECT));
  const trials = skill?.tables.find((rows) => rows[0]?.[0] === "실험" && rows[0]?.[3] === "값");
  expect(trials?.slice(1)).toEqual(trialRows().map(({ trial, view, label, text }) => [trial, view, label, text]));
  for (const { title, todo } of SCENES) {
    expect(skill?.text).toContain(title);
    expect(skill?.text).toContain(todo);
  }
});
