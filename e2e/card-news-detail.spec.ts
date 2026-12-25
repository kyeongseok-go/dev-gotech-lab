/**
 * 카드 상세 — 슬라이드 넘김(버튼·끝 비활성·키보드), 링크 복사, 공유 링크 형식, 이전/다음 카드,
 * 관련 글, OG·canonical 메타, 원문 링크(외부 이동은 URL·속성만 검증), 없는 카드 404.
 */
import type { Page } from "@playwright/test";
import { isMeaningfulTag } from "../src/lib/card-news";
import { PRODUCTION_ORIGIN, blogs, cardViews } from "./support/site";
import { expect, test, gotoReady } from "./support/fixtures";
import { buildStory } from "../src/components/card-news/story";

const counter = (page: Page) => page.locator("p[aria-live=polite]", { hasText: "/" }).first();
const rail = (page: Page) => page.getByRole("region", { name: "카드 슬라이드 — 좌우로 넘겨 보기" });

/** 상세 테스트 대상: 최신·가장 오래된·중간·원문 미디어 링크·출처 없음(있으면) */
const picks = [
  cardViews[0],
  cardViews[cardViews.length - 1],
  cardViews[Math.floor(cardViews.length / 2)],
  cardViews.find((c) => c.source?.isMediaLink),
  cardViews.find((c) => !c.external_link),
].filter((c, i, arr): c is (typeof cardViews)[number] => !!c && arr.findIndex((x) => x?.id === c.id) === i);

for (const card of picks) {
  const path = `/card-news/${card.id}`;
  const index = cardViews.findIndex((c) => c.id === card.id);
  const newer = cardViews[index - 1] ?? null;
  const older = cardViews[index + 1] ?? null;

  test.describe(`카드 상세 ${card.serial}`, () => {
    test("모바일: 버튼으로 끝까지 넘기고 처음·끝에서 버튼이 비활성된다", async ({ page, diag }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await gotoReady(page, path);
      const total = await page.locator("li[data-slide]").count();
      expect(total).toBeGreaterThanOrEqual(2);
      const prev = page.getByRole("button", { name: "이전 장" });
      const next = page.getByRole("button", { name: "다음 장" });
      await expect(prev).toBeDisabled();
      await expect(next).toBeEnabled();
      await expect(counter(page)).toContainText(`01 / ${String(total).padStart(2, "0")}`);
      for (let i = 2; i <= total; i++) {
        await next.click();
        await expect(counter(page)).toContainText(`${String(i).padStart(2, "0")} / ${String(total).padStart(2, "0")}`);
      }
      await expect(next).toBeDisabled();
      await expect(prev).toBeEnabled();
      // 마지막 장이 실제로 화면에 보인다
      await expect(page.locator("li[data-slide]").last()).toBeInViewport({ ratio: 0.9 });
      for (let i = total - 1; i >= 1; i--) {
        await prev.click();
        await expect(counter(page)).toContainText(`${String(i).padStart(2, "0")} / `);
      }
      await expect(prev).toBeDisabled();
      diag.assertClean();
    });

    test("키보드: 레일에 포커스 후 → ← 로 넘긴다", async ({ page, diag }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await gotoReady(page, path);
      await rail(page).focus();
      await expect(rail(page)).toBeFocused();
      const before = await rail(page).evaluate((el) => el.scrollLeft);
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => rail(page).evaluate((el) => el.scrollLeft)).toBeGreaterThan(before);
      // → 를 계속 누르면 마지막 장까지 가고 '다음 장'이 비활성된다 (스냅 스크롤이라 한 번에 한 장)
      const total = await page.locator("li[data-slide]").count();
      const next = page.getByRole("button", { name: "다음 장" });
      for (let i = 0; i < total * 3 && (await next.isEnabled()); i++) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(120);
      }
      await expect(next).toBeDisabled();
      await expect(counter(page)).toContainText(`${String(total).padStart(2, "0")} / ${String(total).padStart(2, "0")}`);
      const prev = page.getByRole("button", { name: "이전 장" });
      for (let i = 0; i < total * 3 && (await prev.isEnabled()); i++) {
        await page.keyboard.press("ArrowLeft");
        await page.waitForTimeout(120);
      }
      await expect(prev).toBeDisabled();
      await expect(counter(page)).toContainText("01 / ");
      diag.assertClean();
    });

    test("데스크톱: 메타·원문 링크·공유·이전/다음·관련 글", async ({ page, context, diag }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await gotoReady(page, path);
      const url = `${PRODUCTION_ORIGIN}${path}`;

      await expect(page.locator("h1")).toHaveText(card.title);
      await expect(page.locator(".entry-stamp")).toContainText(card.serial);

      // 메타 — canonical·OG·Twitter 가 운영 주소와 카드 값을 가리킨다
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", url);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", card.title);
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary");
      await expect(page).toHaveTitle(new RegExp(`${card.serial.replace("#", "\\#")}`));
      // 새 그림이 있는 카드는 짧은 제목이 든 공유용 그림을 쓴다
      const shareImage = card.cover?.share ?? card.image_url;
      if (shareImage) {
        await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${PRODUCTION_ORIGIN}${encodeURI(shareImage)}`);
        // og:image 가 가리키는 파일이 실제로 있다
        const img = await page.request.get(encodeURI(shareImage));
        expect(img.status()).toBe(200);
        expect(img.headers()["content-type"]).toMatch(/^image\//);
      }
      const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!);
      expect(ld["@type"]).toBe("BreadcrumbList");
      expect(ld.itemListElement[2].item).toBe(url);

      // 원문 링크 — 외부로 실제 이동하지 않고 주소·새 탭 속성만 확인
      const original = page.getByRole("link", { name: /원문 (보기|미디어 열기)/ });
      if (card.external_link) {
        await expect(original).toHaveAttribute("href", card.external_link);
        await expect(original).toHaveAttribute("target", "_blank");
        await expect(original).toHaveAttribute("rel", /noopener/);
        await expect(page.locator("#fn-1")).toContainText(card.source!.host);
        // 각주 왕복
        await page.locator("#fn-ref-1").click();
        await expect(page).toHaveURL(/#fn-1$/);
        await expect(page.locator("#fn-1")).toBeInViewport();
        await page.getByRole("link", { name: "본문으로 돌아가기" }).click();
        await expect(page).toHaveURL(/#fn-ref-1$/);
      } else {
        await expect(original).toHaveCount(0);
      }

      // 공유 — 링크 복사는 운영 주소, X·Threads 인텐트 형식
      await page.getByRole("button", { name: "링크 복사" }).click();
      await expect(page.getByRole("button", { name: "복사됨" })).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
      await expect(page.getByRole("button", { name: "링크 복사" })).toBeVisible({ timeout: 4000 });

      const x = new URL((await page.getByRole("link", { name: "X에 공유" }).getAttribute("href"))!);
      expect(`${x.origin}${x.pathname}`).toBe("https://twitter.com/intent/tweet");
      expect(x.searchParams.get("text")).toBe(card.title);
      expect(x.searchParams.get("url")).toBe(url);
      const th = new URL((await page.getByRole("link", { name: "Threads에 공유" }).getAttribute("href"))!);
      expect(`${th.origin}${th.pathname}`).toBe("https://www.threads.net/intent/post");
      expect(th.searchParams.get("text")).toBe(`${card.title} ${url}`);
      for (const name of ["X에 공유", "Threads에 공유"]) {
        await expect(page.getByRole("link", { name })).toHaveAttribute("target", "_blank");
        await expect(page.getByRole("link", { name })).toHaveAttribute("rel", /noopener/);
      }

      // 태그 → 목록 필터
      const shownTags = card.tags.filter(isMeaningfulTag);
      for (const tag of shownTags) {
        await expect(page.locator(".spec-table").getByRole("link", { name: `#${tag}`, exact: true })).toHaveAttribute(
          "href",
          `/card-news?tag=${encodeURIComponent(tag)}`,
        );
      }

      // 이전(더 오래된)·다음(더 최신) 카드
      const adj = page.getByRole("navigation", { name: "이전·다음 카드" });
      if (older) await expect(adj.getByRole("link", { name: /이전 카드/ })).toHaveAttribute("href", `/card-news/${older.id}`);
      else await expect(adj.getByRole("link", { name: /이전 카드/ })).toHaveCount(0);
      if (newer) await expect(adj.getByRole("link", { name: /다음 카드/ })).toHaveAttribute("href", `/card-news/${newer.id}`);
      else await expect(adj.getByRole("link", { name: /다음 카드/ })).toHaveCount(0);

      // 이 주제로 쓴 글 — 같은(일반어 아닌) 태그를 가진 공개 글
      const set = new Set(shownTags.map((t) => t.toLowerCase()));
      const want = blogs.filter((b) => b.tags.some((t) => set.has(t.toLowerCase()))).slice(0, 3).map((b) => `/blog/${b.slug}`);
      const related = page.locator("section", { has: page.locator("#related-posts-title") });
      if (want.length > 0) expect(await related.locator("a").evaluateAll((els) => els.map((e) => e.getAttribute("href")))).toEqual(want);
      else await expect(related).toHaveCount(0);

      diag.assertClean();
    });
  });
}

test("이전/다음 카드·전체 보기 링크를 따라가면 실제로 이동한다", async ({ page, diag }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, `/card-news/${cardViews[1].id}`);
  await page.getByRole("navigation", { name: "이전·다음 카드" }).getByRole("link", { name: /다음 카드/ }).click();
  await expect(page).toHaveURL(new RegExp(`/card-news/${cardViews[0].id}$`));
  await page.getByRole("navigation", { name: "이전·다음 카드" }).getByRole("link", { name: /이전 카드/ }).click();
  await expect(page).toHaveURL(new RegExp(`/card-news/${cardViews[1].id}$`));
  await page.getByRole("link", { name: /카드뉴스 전체 보기/ }).click();
  await expect(page).toHaveURL(/\/card-news$/);
  diag.assertClean();
});

test("관련 글이 있는 카드에서 글로 이동한다", async ({ page, diag }) => {
  const withRelated = cardViews.find((c) => {
    const set = new Set(c.tags.filter(isMeaningfulTag).map((t) => t.toLowerCase()));
    return blogs.some((b) => b.tags.some((t) => set.has(t.toLowerCase())));
  });
  test.skip(!withRelated, "태그가 겹치는 카드·글 조합이 데이터에 없음");
  await gotoReady(page, `/card-news/${withRelated!.id}`);
  const link = page.locator("section", { has: page.locator("#related-posts-title") }).locator("a").first();
  const href = await link.getAttribute("href");
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  diag.assertClean();
});

test("없는 카드 번호·비정규 표기(0185, 문자)는 404 다", async ({ page, diag }) => {
  for (const id of ["999999", `0${cardViews[0].id}`, `${cardViews[0].id}.0`, "abc"]) {
    const res = await page.goto(`/card-news/${id}`);
    expect(res?.status(), id).toBe(404);
    diag.allowedStatusUrls.add(res!.url());
  }
  diag.assertClean();
});

test.describe("한 장에 질문 하나", () => {
  const card = cardViews.find((c) => buildStory(c).length === 4)!;
  const slides = buildStory(card);
  const two = (n: number) => String(n).padStart(2, "0");
  const tocButton = (page: Page, i: number) => page.getByRole("list", { name: "카드 목차" }).getByRole("button").nth(i);
  const atSlide = async (page: Page, i: number) => {
    await expect(counter(page)).toContainText(`${two(i + 1)} / ${two(slides.length)}`);
    await expect(tocButton(page, i)).toHaveAttribute("aria-current", "step");
    await expect(page.locator("li[data-slide]").nth(i)).toBeInViewport({ ratio: 0.9 });
  };

  test("장마다 질문이 하나씩 있고, 넓은 화면에서도 한 번에 한 장만 보인다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, `/card-news/${card.id}`);
    await expect(page.locator("li[data-slide] h3")).toHaveText(slides.map((s) => s.question));
    await atSlide(page, 0);
    await expect(page.locator("li[data-slide]").nth(1)).not.toBeInViewport({ ratio: 0.05 });
    diag.assertClean();
  });

  test("목차를 누르거나 Home·End 를 누르면 그 장으로 간다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, `/card-news/${card.id}`);
    await tocButton(page, 2).click();
    await atSlide(page, 2);
    await page.keyboard.press("Home");
    await atSlide(page, 0);
    await page.keyboard.press("End");
    await atSlide(page, slides.length - 1);
    diag.assertClean();
  });

  test("원문 링크에 초점이 있으면 Home·End 는 장이 아니라 페이지를 움직인다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, `/card-news/${card.id}`);
    await page.getByRole("link", { name: /원문 (보기|미디어 열기)/ }).focus();
    await page.keyboard.press("End");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await expect(counter(page)).toContainText(`01 / ${two(slides.length)}`);
    diag.assertClean();
  });

  test("끝 장에서도 버튼의 초점이 남고, 장 제목을 함께 알린다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page, `/card-news/${card.id}`);
    const next = page.getByRole("button", { name: "다음 장" });
    for (let i = 1; i < slides.length; i++) {
      await next.click();
      await expect(counter(page)).toContainText(slides[i].question);
    }
    await expect(next).toBeDisabled();
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
    await atSlide(page, slides.length - 1);
    diag.assertClean();
  });

  test("첫 장의 대표 이미지는 넓은 화면에만 나오고, 좁은 화면은 받지도 않는다", async ({ page, diag }) => {
    const pick = cardViews.find((c) => c.image_url && c.points.length === 0 && !buildStory(c)[0].figure)!;
    const requested: string[] = [];
    page.on("request", (req) => { if (req.url().includes("card-news%2F")) requested.push(req.url()); });
    const image = page.locator('li[data-slide="what"] img');
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page, `/card-news/${pick.id}`);
    await page.waitForLoadState("networkidle");
    await expect(image).toBeHidden();
    expect(requested).toEqual([]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    diag.assertClean();
  });

  test("다음 장을 빠르게 두 번 누르면 두 장 넘어간다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page, `/card-news/${card.id}`);
    const next = page.getByRole("button", { name: "다음 장" });
    await next.click();
    await next.click();
    await atSlide(page, 2);
    diag.assertClean();
  });

  test("모션 줄이기 설정이면 부드러운 이동 없이 바로 넘어간다", async ({ page, diag }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page, `/card-news/${card.id}`);
    const moved = await page.evaluate(() => {
      const rail = document.querySelector<HTMLElement>(".cn-rail")!;
      document.querySelector<HTMLButtonElement>('button[aria-label="다음 장"]')!.click();
      return rail.scrollLeft / rail.clientWidth;
    });
    expect(moved).toBeCloseTo(1, 1);
    await atSlide(page, 1);
    diag.assertClean();
  });
});

test.describe("요점", () => {
  const withPoints = cardViews.filter((c) => c.points.length > 0);
  const card = withPoints.find((c) => c.original_title)!;

  test("요점 3~5개가 슬라이드보다 먼저, 본문에서 가장 큰 글자로 나온다", async ({ page, diag }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await gotoReady(page, `/card-news/${card.id}`);
      const items = page.locator(".cn-brief-points > li");
      await expect(items).toHaveText(card.points);
      const size = await items.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size).toBeGreaterThanOrEqual(18);
      expect((await items.last().boundingBox())!.y).toBeLessThan((await page.locator(".cn-stage").boundingBox())!.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    }
    diag.assertClean();
  });

  test("원문 보기 옆에 매체 이름과 원문 제목이 있고, 원문 링크는 하나뿐이다", async ({ page, diag }) => {
    await gotoReady(page, `/card-news/${card.id}`);
    const box = page.getByRole("complementary", { name: "원문" });
    await expect(box).toContainText(card.source!.name);
    await expect(box).toContainText(card.original_title!);
    await expect(box.getByRole("link", { name: /원문 보기/ })).toHaveAttribute("href", card.external_link!);
    await expect(page.getByRole("link", { name: /원문 보기/ })).toHaveCount(1);
    diag.assertClean();
  });

  test("요점이 없는 옛 카드는 요약과 슬라이드가 예전 그대로 나온다", async ({ page, diag }) => {
    const old = cardViews.find((c) => c.points.length === 0 && c.external_link && c.excerpt)!;
    await gotoReady(page, `/card-news/${old.id}`);
    await expect(page.locator(".cn-brief")).toHaveCount(0);
    await expect(page.locator(".quote-specimen")).toBeVisible();
    await expect(page.locator(".cn-stage").getByRole("link", { name: /원문 (보기|미디어 열기)/ })).toBeVisible();
    diag.assertClean();
  });
});

test.describe("스크립트가 꺼진 브라우저", () => {
  test.use({ javaScriptEnabled: false });

  test("모든 장이 세로로 펼쳐져 마우스만으로 읽힌다", async ({ page }) => {
    const card = cardViews[0];
    await page.goto(`/card-news/${card.id}`);
    const slides = page.locator("li[data-slide]");
    await expect(slides).toHaveCount(buildStory(card).length);
    const boxes = await Promise.all((await slides.all()).map(async (s) => (await s.boundingBox())!));
    for (const [i, box] of boxes.entries()) {
      expect(box.x).toBe(boxes[0].x);
      if (i > 0) expect(box.y).toBeGreaterThanOrEqual(boxes[i - 1].y + boxes[i - 1].height - 1);
    }
    await expect(page.getByRole("button", { name: "다음 장" })).toBeHidden();
  });
});

test("공식 자료를 쓴 카드는 그림의 출처와 이용 조건을 화면에 밝힌다", async ({ page, diag }) => {
  const official = cardViews.filter((c) => c.cover?.kind === "official");
  expect(official.length).toBeGreaterThan(0);
  for (const card of official) {
    await gotoReady(page, `/card-news/${card.id}`);
    const credit = card.cover!.credit!;
    const record = page.locator("dl.spec-table");
    await expect(record).toContainText("공식 자료");
    await expect(record).toContainText(credit.license);
    await expect(record.getByRole("link", { name: credit.text })).toHaveAttribute("href", credit.url);
  }
  diag.assertClean();
});

test.describe("손가락으로 밀기", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("왼쪽으로 밀면 다음 장으로 넘어가고 위치 표시가 바뀐다", async ({ page, browserName, diag }) => {
    test.skip(browserName !== "chromium", "터치 밀기 흉내는 크로미움 프로토콜로만 낸다");
    await gotoReady(page, `/card-news/${cardViews[0].id}`);
    await rail(page).scrollIntoViewIfNeeded();
    const box = (await rail(page).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.synthesizeScrollGesture", {
      x: box.x + box.width * 0.8,
      y: box.y + box.height / 2,
      xDistance: -box.width * 0.6,
      gestureSourceType: "touch",
    });
    await expect(counter(page)).toContainText("02 / ");
    await expect(page.locator("li[data-slide]").nth(1)).toBeInViewport({ ratio: 0.9 });
    diag.assertClean();
  });

  test("장 위에서 위로 밀면 페이지가 세로로 내려간다", async ({ page, browserName, diag }) => {
    test.skip(browserName !== "chromium", "터치 밀기 흉내는 크로미움 프로토콜로만 낸다");
    await gotoReady(page, `/card-news/${cardViews[0].id}`);
    await rail(page).scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    const box = (await rail(page).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.synthesizeScrollGesture", {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      yDistance: -300,
      gestureSourceType: "touch",
    });
    expect((await page.evaluate(() => window.scrollY)) - before).toBeGreaterThan(150);
    await expect(counter(page)).toContainText("01 / ");
    diag.assertClean();
  });
});
