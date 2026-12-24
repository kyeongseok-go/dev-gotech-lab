/** 글과 글 사이의 연결 — 본문 링크 추출, "이 글을 언급한 글", 이웃 글 도판, 지식 그래프 반영 */
import type { Page } from "@playwright/test";
import { localNeighbors } from "../src/lib/graph/neighbors";
import { postSlugFromHref } from "../src/lib/post-links";
import { SERIES } from "../src/lib/series";
import { PRODUCTION_ORIGIN, blogs } from "./support/site";
import { expect, gotoReady, horizontalOverflow, test } from "./support/fixtures";

const hrefOf = (slug: string) => `/blog/${slug}`;
const backlinksOf = (slug: string) => blogs.filter((b) => b.slug !== slug && b.links.includes(slug)).map((b) => b.slug);
const hrefsIn = (page: Page, selector: string) =>
  page.locator(`${selector} a`).evaluateAll((els) => els.map((e) => e.getAttribute("href")));

test("글 주소에서 slug 를 적힌 그대로 뽑고, 글이 아닌 주소는 거른다", () => {
  for (const href of ["/blog/a", "/blog/a/", "/blog/a#절", "/blog/a?x=1", `${PRODUCTION_ORIGIN}/blog/a`]) expect(postSlugFromHref(href), href).toBe("a");
  expect(postSlugFromHref("/blog/hello_World")).toBe("hello_World");
  for (const href of ["/blog", "/blog/", "/blog?tag=x", "#절", "/projects/a", "https://example.com/blog/a", "mailto:a@example.com"]) expect(postSlugFromHref(href), href).toBeNull();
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

test("함께 읽을 기록이 세 편보다 적어도 빈 칸이 남지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const post of blogs) {
    await page.goto(hrefOf(post.slug));
    const list = page.locator('section[aria-labelledby="related-title"] ul');
    if ((await list.count()) === 0) continue;
    const gap = await list.evaluate((ul) => ul.getBoundingClientRect().right - ul.lastElementChild!.getBoundingClientRect().right);
    expect(gap, post.slug).toBeLessThanOrEqual(1.5);
  }
});

test("언급한 글을 누르면 그 글이 열린다", async ({ page }) => {
  const post = blogs.find((b) => backlinksOf(b.slug).length > 0)!;
  const from = blogs.find((b) => b.slug === backlinksOf(post.slug)[0])!;
  await gotoReady(page, hrefOf(post.slug));
  await page.getByRole("region", { name: "이 글을 언급한 글" }).getByRole("link", { name: from.title }).click();
  await expect(page.locator("h1")).toHaveText(from.title);
});

test.describe("이웃 글", () => {
  const links: [string, string][] = [["post:a", "project:p"], ["post:a", "post:b"], ["post:c", "post:a"], ["post:a", "post:d"], ["post:d", "post:a"], ["post:x", "post:y"]];

  test("이어진 글만, 방향과 함께, 서로 언급한 글부터 고른다", () => {
    expect(localNeighbors("post:a", links, 8)).toEqual([
      { id: "post:d", direction: "both" },
      { id: "post:b", direction: "out" },
      { id: "post:c", direction: "in" },
    ]);
    expect(localNeighbors("post:none", links, 8)).toEqual([]);
  });

  test("연재의 앞뒤 편은 먼저 고르되 방향은 본문 링크로만 정한다", () => {
    expect(localNeighbors("post:a", links, 8, ["post:prev", "post:b"])).toEqual([
      { id: "post:prev", direction: "none" },
      { id: "post:b", direction: "out" },
      { id: "post:d", direction: "both" },
      { id: "post:c", direction: "in" },
    ]);
  });

  test("최대 개수를 넘기지 않고, 넘칠 때도 연재의 앞뒤 편은 남긴다", () => {
    const many = Array.from({ length: 12 }, (_, i): [string, string] => ["post:a", `post:n${i}`]);
    const found = localNeighbors("post:a", many, 8, ["post:prev"]);
    expect(found).toHaveLength(8);
    expect(found[0].id).toBe("post:prev");
  });

  const MAX_NEIGHBORS = 8;
  /** 이웃이 될 수 있는 글 — 연재의 앞뒤 편(늘 나와야 함)과 본문 링크(양방향, 8개까지) */
  const neighborsOf = (slug: string) => {
    const def = SERIES.find((s) => s.pattern.test(slug));
    const order = (s: string) => Number(def!.pattern.exec(s)![1]);
    const beside = def ? blogs.filter((b) => def.pattern.test(b.slug) && Math.abs(order(b.slug) - order(slug)) === 1).map((b) => b.slug) : [];
    const mine = blogs.find((b) => b.slug === slug)!.links;
    return { beside, all: [...new Set([...beside, ...mine, ...backlinksOf(slug)])] };
  };

  test("모든 글에서 이웃이 이름 있는 링크로 나오고 8개를 넘지 않는다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const post of blogs) {
      await page.goto(hrefOf(post.slug));
      const items = page.getByRole("navigation", { name: "이웃 글" }).locator("li a");
      const found = await items.evaluateAll((els) => els.map((e) => ({ href: e.getAttribute("href")!, text: e.textContent! })));
      const { beside, all } = neighborsOf(post.slug);
      const hrefs = found.map((f) => f.href);
      expect(new Set(hrefs).size, post.slug).toBe(Math.min(all.length, MAX_NEIGHBORS));
      expect(all.map(hrefOf), post.slug).toEqual(expect.arrayContaining(hrefs));
      expect(hrefs, post.slug).toEqual(expect.arrayContaining(beside.map(hrefOf)));
      for (const f of found) expect(f.text).toContain(blogs.find((b) => hrefOf(b.slug) === f.href)!.title);
      await expect(page.getByRole("navigation", { name: "글 목차" })).toBeInViewport();
    }
    diag.assertClean("이웃 글");
  });

  test("데스크톱은 선으로 잇고 Tab 으로 차례로 닿는다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, hrefOf("karpathy-wiki-series-04-slash-commands"));
    const nav = page.getByRole("navigation", { name: "이웃 글" });
    const items = nav.locator("li a");
    await expect(nav.locator("li svg path").first()).toBeVisible();
    await items.first().focus();
    for (let i = 1; i < (await items.count()); i++) {
      await page.keyboard.press("Tab");
      await expect(items.nth(i)).toBeFocused();
    }
  });

  test("목차가 길어 칸 안에서 잘려도 지금 읽는 절은 늘 보인다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 768 });
    await gotoReady(page, hrefOf("building-with-claude-day0-day1"));
    const toc = page.getByRole("navigation", { name: "글 목차" });
    expect(await toc.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    const last = await toc.locator("a").last().getAttribute("href");
    await page.evaluate((id) => document.getElementById(id)!.scrollIntoView(), decodeURIComponent(last!.slice(1)));
    const current = toc.locator('a[aria-current="location"]');
    await expect(current).toHaveAttribute("href", last!);
    await expect.poll(() => current.evaluate((el) => {
      const [item, box] = [el.getBoundingClientRect(), el.closest("nav")!.getBoundingClientRect()];
      return item.top >= box.top && item.bottom <= box.bottom + 1;
    })).toBe(true);
  });

  test("낮은 화면에서도 모든 이웃 글이 초점을 받으면 화면 안에 다 보인다", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 600 });
    const most = [...blogs].sort((a, b) => neighborsOf(b.slug).all.length - neighborsOf(a.slug).all.length)[0];
    await gotoReady(page, hrefOf(most.slug));
    await page.locator("#article-body h2").nth(1).scrollIntoViewIfNeeded();
    const items = page.getByRole("navigation", { name: "이웃 글" }).locator("li a");
    await items.first().focus();
    for (let i = 0; i < (await items.count()); i++) {
      if (i > 0) await page.keyboard.press("Tab");
      await expect(items.nth(i)).toBeFocused();
      await expect(items.nth(i)).toBeInViewport({ ratio: 1 });
    }
  });

  test("모바일은 연재 목록·언급한 글에 없는 글만 선 없이 보여 주고, 남는 글이 없으면 그리지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const counts: number[] = [];
    for (const post of blogs) {
      await page.goto(hrefOf(post.slug));
      const nav = page.getByRole("navigation", { name: "이웃 글" });
      const shown = await nav.locator("li a:visible").evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
      const def = SERIES.find((s) => s.pattern.test(post.slug));
      const elsewhere = [...blogs.filter((b) => def?.pattern.test(b.slug)).map((b) => b.slug), ...backlinksOf(post.slug)];
      const { all } = neighborsOf(post.slug);
      const rest = all.filter((s) => !elsewhere.includes(s)).map(hrefOf);
      expect(rest, post.slug).toEqual(expect.arrayContaining(shown));
      if (all.length <= MAX_NEIGHBORS) expect(shown.length, post.slug).toBe(rest.length);
      await expect(nav, post.slug).toHaveCount(shown.length > 0 ? 1 : 0);
      await expect(nav.locator("svg:visible")).toHaveCount(0);
      expect((await horizontalOverflow(page)).overflow, post.slug).toBeLessThanOrEqual(0);
      counts.push(shown.length);
    }
    // 두 경우가 모두 실제 글로 확인됐는지
    expect(Math.min(...counts)).toBe(0);
    expect(Math.max(...counts)).toBeGreaterThan(0);
  });

  test("본문 링크가 지식 그래프의 선으로도 이어진다", async ({ page }) => {
    await gotoReady(page, "/graph?node=post:safeshare-dev-story");
    await expect(page.getByRole("region", { name: "선택한 항목" }).getByRole("button", { name: /ParkMate 개발기/ })).toBeVisible();
  });
});
