/** 고텍이와 친구들 — 스크롤하면 모여드는 움직임. 고르기와 글 링크는 home-laptop.spec.ts 에 있다 */
import type { Page } from "@playwright/test";
import { ENTER, follow, goalAt, walkFrames } from "../src/components/home/cast/gather";
import { CAST } from "../src/lib/cast";
import { expect, gotoReady, horizontalOverflow, test } from "./support/fixtures";

const ids = CAST.map((c) => c.id);

/** 무대 위끝이 화면 위에서 top 만큼 떨어지게 스크롤한다 */
const placeStage = (page: Page, top: number) => page.evaluate((y) => {
  const stage = document.querySelector(".cast-stage")!;
  window.scrollTo({ top: window.scrollY + stage.getBoundingClientRect().top - y, behavior: "instant" });
}, top);

/** 캐릭터마다 지금 보이는 정도와 제자리에서 벗어난 거리(px) */
const poses = (page: Page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>(".cast-one")].map((one) => {
  const style = getComputedStyle(one.querySelector(".cast-walk")!);
  const { e, f } = new DOMMatrix(style.transform);
  return [one.dataset.id!, { opacity: Number(style.opacity), away: Math.hypot(e, f), name: Number(getComputedStyle(one.querySelector(".cast-name")!).opacity) }];
})));
const isStanding = async (page: Page) => Object.values(await poses(page)).every((p) => p.opacity === 1 && p.name === 1 && p.away < 0.5);

test.describe("모여드는 계산", () => {
  test("모두 들어오는 때가 있고, 고텍이가 가장 먼저 서며, 끝나면 제자리다", () => {
    expect(Object.keys(ENTER).sort()).toEqual([...ids].sort());
    for (const [id, enter] of Object.entries(ENTER)) {
      if (id !== "gotechy") expect(enter.to, id).toBeGreaterThan(ENTER.gotechy.to);
      expect(enter.to).toBeLessThanOrEqual(1);
      const { figure } = walkFrames(enter);
      expect(figure[0].opacity).toBe(0);
      expect(figure.at(-1)!.opacity).toBe(1);
      const numbers = String(figure.at(-1)!.transform).match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
      numbers.slice(0, 3).forEach((n) => expect(Math.abs(n), id).toBeLessThan(1e-6));
    }
  });

  test("한 번에 끝까지 내려도 제 걸음으로 따라가고, 다 따라가면 멈춘다", () => {
    let pace = { p: 0, v: 0 };
    let frames = 0;
    while ((pace.p !== 1 || pace.v !== 0) && frames < 1000) { pace = follow(pace, 1, 1 / 60); frames++; }
    expect(frames / 60).toBeGreaterThan(1.5);
    expect(frames / 60).toBeLessThan(5);
    expect(goalAt(900, 700, 900)).toBe(0);
    expect(goalAt(0, 700, 900)).toBe(1);
  });
});

test.describe("모여들기", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("내리면 고텍이부터 차례로 서고, 올리면 거꾸로 가며, 다 서면 계산을 멈춘다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    await placeStage(page, 880);
    await expect.poll(async () => (await poses(page)).gotechy.opacity).toBe(0);
    await placeStage(page, 520);
    await expect.poll(async () => (await poses(page)).gotechy.opacity).toBe(1);
    expect((await poses(page)).bug.opacity).toBe(0);
    await placeStage(page, 0);
    await expect.poll(() => isStanding(page), { timeout: 10_000 }).toBe(true);

    const calls = await page.evaluate(async () => {
      let count = 0;
      const stage = document.querySelector(".cast-stage")!;
      const read = stage.getBoundingClientRect.bind(stage);
      stage.getBoundingClientRect = () => { count++; return read(); };
      await new Promise((done) => setTimeout(done, 600));
      return count;
    });
    expect(calls, "다 섰는데 자리를 계속 잰다").toBe(0);

    await placeStage(page, 880);
    await expect.poll(async () => Math.max(...Object.values(await poses(page)).map((p) => p.opacity)), { timeout: 10_000 }).toBe(0);
    diag.assertClean();
  });

  test("걸어오는 중에도 누르면 이야기가 나오고, 키보드로 고르면 바로 다 선다", async ({ page }) => {
    await gotoReady(page, "/");
    await placeStage(page, 520);
    await page.locator('label[for="cast-gotechy"]').click();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isStanding(page), { timeout: 1000 }).toBe(true);
    await expect(page.locator(".cast-note:visible")).toHaveCount(1);
  });

  test("움직임 줄이기면 처음부터 다 서 있고, 도중에 켜도 바로 선다", async ({ page }) => {
    await gotoReady(page, "/");
    await placeStage(page, 700);
    await expect.poll(() => isStanding(page)).toBe(false);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => isStanding(page)).toBe(true);
    await gotoReady(page, "/");
    await placeStage(page, 880);
    expect(await isStanding(page)).toBe(true);
    expect(await page.evaluate(() => document.querySelector(".cast-stage")!.getAnimations({ subtree: true }).length)).toBe(0);
  });

  test("자바스크립트가 없어도 모두 서 있고 민트를 고를 수 있다", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto("/");
    for (const id of ids) await expect(page.locator(`.cast-one[data-id="${id}"] .cast-pic`)).toBeVisible();
    await page.locator('label[for="cast-mint"]').click();
    await expect(page.locator('.cast-note[data-id="mint"]')).toContainText("궁금하면 일단 눌러 봐요.");
    await context.close();
  });
});

for (const width of [320, 390, 768, 1024]) {
  test(`${width}px 에서 모여드는 도중에도 가로로 넘치지 않고, 끝나면 이름표가 무대 안에 있다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await gotoReady(page, "/");
    for (const top of [600, 300, 0]) {
      await placeStage(page, top);
      await page.waitForTimeout(400);
      expect((await horizontalOverflow(page)).overflow).toBe(0);
    }
    await expect.poll(() => isStanding(page), { timeout: 10_000 }).toBe(true);
    const outside = await page.evaluate(() => {
      const stage = document.querySelector(".cast-stage")!.getBoundingClientRect();
      return [...document.querySelectorAll(".cast-name")].filter((el) => {
        const box = el.getBoundingClientRect();
        return box.left < stage.left || box.right > stage.right || box.top < stage.top || box.bottom > stage.bottom;
      }).map((el) => el.textContent);
    });
    expect(outside).toEqual([]);
  });
}
