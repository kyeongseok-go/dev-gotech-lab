/**
 * 카드 대표 이미지 — 이미지가 있는 카드는 목록에서 이미지가 보인다.
 * 목록을 고치다가 그림이 통째로 빠진 적이 있어(2026-12) 자리마다 고정한다.
 * 회사 로고가 든 그림이 나오는 화면에는 상표 표기가 함께 있어야 한다.
 */
import type { Locator, Page } from "@playwright/test";
import { CARD_INDEX_URL, LOGO_NOTICE, toGalleryCard } from "../src/lib/card-news";
import { cardViews, cards } from "./support/site";
import { expect, test, gotoReady } from "./support/fixtures";

const LEAD = 1;
const PAGE = 24;
/** 이보다 작으면 "보인다"고 하지 않는다 (px) */
const MIN_ROW = 88;
const MIN_LEAD = 240;

const rows = (page: Page) => page.locator('section[aria-labelledby="archive-title"] li');
const lead = (page: Page) => page.locator('article[aria-labelledby="latest-title"]');

/** 그림이 실제로 그려졌고(깨지지 않음) 정사각으로 충분히 크다 */
async function expectShown(img: Locator, minSize: number, name: string) {
  await img.scrollIntoViewIfNeeded();
  await expect(img, name).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { message: name }).toBe(true);
  const box = (await img.boundingBox())!;
  expect(box.width, name).toBeGreaterThanOrEqual(minSize);
  expect(Math.abs(box.width - box.height), `${name} 정사각`).toBeLessThanOrEqual(1);
}

for (const width of [375, 1440]) {
  test(`이미지가 있는 카드는 목록에서 이미지가 보인다 (${width}px)`, async ({ page, diag }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoReady(page, "/card-news");
    expect(cardViews[0].image_url, "최신 카드에 이미지가 있어야 이 검사가 뜻이 있다").toBeTruthy();
    await expectShown(lead(page).locator("img"), MIN_LEAD, "최신 카드");

    await expect(rows(page)).toHaveCount(PAGE);
    for (const [i, card] of cardViews.slice(LEAD, LEAD + PAGE).entries()) {
      const img = rows(page).nth(i).locator("img");
      if (!card.image_url) {
        await expect(img, card.serial).toHaveCount(0);
        continue;
      }
      await expectShown(img, MIN_ROW, card.serial);
      await expect(img).toHaveAttribute("alt", new RegExp(card.title.slice(0, 12).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      expect(decodeURIComponent((await img.getAttribute("src"))!), card.serial).toContain(card.image_url);
    }
    diag.assertClean();
  });
}

test("더 보기와 검색 결과에서도 이미지가 보인다", async ({ page, diag }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoReady(page, "/card-news");
  await page.getByRole("button", { name: /더 보기/ }).click();
  await expect(rows(page)).toHaveCount(PAGE * 2);
  await expectShown(rows(page).nth(PAGE * 2 - 1).locator("img"), MIN_ROW, "더 보기 마지막 줄");
  await page.getByRole("searchbox", { name: "카드뉴스 검색" }).fill("Anthropic");
  await expect(page.getByText(/결과\s*\d+\s*건/)).toBeVisible();
  await expectShown(rows(page).first().locator("img"), MIN_ROW, "검색 첫 줄");
  diag.assertClean();
});

test("첫 화면 밖 이미지는 늦게 받고, 자리는 미리 잡아 둔다", async ({ page, diag }) => {
  await gotoReady(page, "/card-news");
  const first = lead(page).locator("img");
  await expect(first).toHaveAttribute("loading", "eager");
  await expect(first).toHaveAttribute("fetchpriority", "high");
  const attrs = await rows(page)
    .locator("img")
    .evaluateAll((els) => els.map((el) => [el.getAttribute("loading"), el.getAttribute("width"), el.getAttribute("height")]));
  expect(attrs.length).toBeGreaterThan(0);
  for (const [loading, width, height] of attrs) {
    expect(loading).toBe("lazy");
    expect(Number(width)).toBeGreaterThan(0);
    expect(width).toBe(height);
  }
  diag.assertClean();
});

test("이미지가 없는 카드는 깨진 그림 대신 분류와 번호가 든 칸으로 나온다", async ({ page, diag }) => {
  const data = cards.map((c, i) => toGalleryCard(i === LEAD ? { ...c, image_url: null } : c));
  await page.route(`**${CARD_INDEX_URL}`, (route) => route.fulfill({ json: data }));
  await gotoReady(page, "/card-news");
  await page.getByRole("button", { name: /더 보기/ }).click();
  await expect(rows(page)).toHaveCount(PAGE * 2);
  const row = rows(page).first();
  await expect(row.locator("img")).toHaveCount(0);
  const slot = row.locator(".cn-thumb");
  await expect(slot).toContainText(cardViews[LEAD].serial);
  expect((await slot.boundingBox())!.width).toBeGreaterThanOrEqual(MIN_ROW);
  await expect(rows(page).nth(1).locator("img")).toHaveCount(1);
  diag.assertClean();
});

test("줄인 이미지를 못 받으면 원본으로, 원본도 없으면 글자 칸으로 바뀐다", async ({ page }) => {
  const target = cardViews[LEAD];
  // 무료 변환 한도를 넘긴 상황을 흉내 낸다
  await page.route(/\/_next\/image\?/, (route) => route.fulfill({ status: 500, body: "" }));
  await page.route(`**${encodeURI(cardViews[LEAD + 1].image_url!)}`, (route) => route.fulfill({ status: 404, body: "" }));
  await gotoReady(page, "/card-news");
  await expectShown(rows(page).first().locator("img"), MIN_ROW, target.serial);
  const src = await rows(page).first().locator("img").evaluate((el: HTMLImageElement) => el.src);
  expect(decodeURIComponent(new URL(src).pathname)).toBe(target.image_url);
  await rows(page).nth(1).scrollIntoViewIfNeeded();
  await expect(rows(page).nth(1).locator(".cn-thumb")).toContainText(cardViews[LEAD + 1].serial);
});

test("로고가 든 카드는 상세에 상표 주인을, 목록에는 상표 표기를 보여 준다", async ({ page, diag }) => {
  await gotoReady(page, "/card-news");
  await expect(page.locator("main").getByText(LOGO_NOTICE)).toBeVisible();
  const card = cardViews.find((c) => c.cover?.logo)!;
  expect(card, "로고를 쓴 카드가 있어야 한다").toBeTruthy();
  await gotoReady(page, `/card-news/${card.id}`);
  await expect(page.locator("main")).toContainText(LOGO_NOTICE);
  await expect(page.locator("dl.spec-table")).toContainText(`${card.cover!.logo!.owner}의 상표`);
  const plain = cardViews.find((c) => c.cover && !c.cover.logo)!;
  await gotoReady(page, `/card-news/${plain.id}`);
  await expect(page.locator("main")).not.toContainText(LOGO_NOTICE);
  diag.assertClean();
});

test("Google 로고가 든 카드는 출처 문구를 함께 적는다", async ({ page, diag }) => {
  const card = cardViews.find((c) => c.cover?.logo?.credit);
  test.skip(!card, "출처 문구가 필요한 로고를 쓴 카드가 없음");
  await gotoReady(page, `/card-news/${card!.id}`);
  await expect(page.locator("main")).toContainText(card!.cover!.logo!.credit!);
  diag.assertClean();
});
