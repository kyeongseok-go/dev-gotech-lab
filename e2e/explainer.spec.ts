/** 해설 글 도판 — 흐름도(FlowSteps)와 화면 간격 실험(GlanceLab) */
import { glanceTimes, isSeen, missChance } from "../src/lib/glance";
import { readingMinutes } from "../src/lib/reading-time";
import { expect, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/skydive-computer-use-explained";

test.describe("화면 간격 계산", () => {
  test("찍는 시각은 0초부터 간격대로, 끝을 넘지 않는다", () => {
    expect(glanceTimes(4, 12)).toEqual([0, 4, 8, 12]);
    expect(glanceTimes(5, 12)).toEqual([0, 5, 10]);
  });

  test("다음 사진 전에 사라진 알림은 못 본다", () => {
    expect(isSeen(4, 4.4, 2)).toBe(false);
    expect(isSeen(4, 4.4, 3.6)).toBe(true);
    expect(isSeen(1, 4.4, 0.6)).toBe(true);
    expect(isSeen(1, 4.4, 0.4)).toBe(false);
  });

  test("놓칠 확률은 간격보다 오래 떠 있으면 0이다", () => {
    expect(missChance(4, 1)).toBeCloseTo(0.75);
    expect(missChance(1, 3)).toBe(0);
  });
});

test.describe("읽는 시간", () => {
  test("화면에 읽히는 글자만 센다", () => {
    expect(readingMinutes("가".repeat(1500))).toBe(3);
    expect(readingMinutes(`[링크](https://example.com/${"a".repeat(3000)})`)).toBe(1);
  });

  test("글 상세에 원문 기준 시간이 나온다", async ({ page }) => {
    await page.goto("/blog/workmate-dev-story");
    await expect(page.getByText(/^\d+ min read$/)).toHaveText(/^\d min read$/);
  });
});

test.describe("도판", () => {
  test("흐름도는 한 단계씩 펼쳐지고 키보드로도 열린다", async ({ page, diag }) => {
    await page.goto(POST);
    const steps = page.getByRole("figure", { name: /오픈소스 3종이/ }).locator("details");
    await expect(steps).toHaveCount(9);
    await expect(steps.nth(0)).toHaveAttribute("open", "");
    await steps.nth(3).locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(steps.nth(3)).toHaveAttribute("open", "");
    await expect(steps.nth(0)).not.toHaveAttribute("open", "");
    diag.assertClean("흐름도");
  });

  test("알림 시간을 늘리면 놓친 알림을 보게 된다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: "화면을 보는 간격과 놓치는 알림" });
    const row = lab.getByRole("listitem").filter({ hasText: "한 번 일할 때마다 1장" });
    await expect(row).toContainText("놓쳤어요");
    await lab.getByRole("slider", { name: /알림이 떠 있는 시간/ }).fill("4");
    await expect(row).toContainText("봤어요");
    await expect(row).toContainText("놓칠 확률 0%");
  });
});
