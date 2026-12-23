/** 글과 글 사이의 연결 — 본문 링크 추출, "이 글을 언급한 글" */
import type { Page } from "@playwright/test";
import { extractPostLinks } from "../src/lib/post-links";
import { blogs } from "./support/site";
import { expect, gotoReady, test } from "./support/fixtures";

const hrefOf = (slug: string) => `/blog/${slug}`;
const backlinksOf = (slug: string) => blogs.filter((b) => b.slug !== slug && b.links.includes(slug)).map((b) => b.slug);
const hrefsIn = (page: Page, selector: string) =>
  page.locator(`${selector} a`).evaluateAll((els) => els.map((e) => e.getAttribute("href")));

test.describe("본문 링크 추출", () => {
  test("마크다운 링크와 href 를 한 번씩만 뽑고, 앵커는 뗀다", () => {
    const raw = `[가](/blog/a) 와 [나](/blog/b#둘째-절), 다시 [가](/blog/a "제목")\n<Card href="/blog/c" />`;
    expect(extractPostLinks(raw)).toEqual(["a", "b", "c"]);
  });

  test("코드 속 주소, 목록 필터 주소, 바깥 주소는 세지 않는다", () => {
    const raw = "```md\n[가](/blog/a)\n```\n`[나](/blog/b)` [태그](/blog?tag=x) [밖](https://example.com/blog/c) [목록](/blog)";
    expect(extractPostLinks(raw)).toEqual([]);
  });
});

test("본문 링크는 공개된 다른 글만 가리킨다", () => {
  const known = new Set(blogs.map((b) => b.slug));
  const wrong = blogs.flatMap((b) => b.links.filter((l) => l === b.slug || !known.has(l)).map((l) => `${b.slug} → ${l}`));
  expect(wrong).toEqual([]);
});

test("언급한 글이 있으면 모두 보여 주고, 없으면 아무것도 그리지 않는다", async ({ page, diag }) => {
  for (const post of blogs) {
    await page.goto(hrefOf(post.slug));
    const expected = backlinksOf(post.slug);
    const section = page.getByRole("region", { name: "이 글을 언급한 글" });
    await expect(section, post.slug).toHaveCount(expected.length > 0 ? 1 : 0);
    expect(await hrefsIn(page, 'section[aria-labelledby="backlinks-title"]'), post.slug).toEqual(expected.map(hrefOf));
    // 바로 아래 "함께 읽을 기록"에 같은 글이 또 나오지 않는다
    for (const href of await hrefsIn(page, 'section[aria-labelledby="related-title"]')) expect(expected.map(hrefOf)).not.toContain(href);
  }
  diag.assertClean("백링크");
});

test("언급한 글을 누르면 그 글이 열린다", async ({ page }) => {
  const post = blogs.find((b) => backlinksOf(b.slug).length > 0)!;
  const from = blogs.find((b) => b.slug === backlinksOf(post.slug)[0])!;
  await gotoReady(page, hrefOf(post.slug));
  await page.getByRole("region", { name: "이 글을 언급한 글" }).getByRole("link", { name: from.title }).click();
  await expect(page.locator("h1")).toHaveText(from.title);
});
