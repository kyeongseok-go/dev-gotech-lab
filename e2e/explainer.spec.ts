/** 해설 글 도판 — 흐름도와 장면, 화면 간격 실험, 제품 고르기, 승인 시험 */
import { glanceTimes, isSeen, isShowing, lastGlance, missChance } from "../src/lib/glance";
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

  test("모델은 마지막으로 찍은 사진만 안다", () => {
    expect(lastGlance(4, 5)).toBe(4);
    expect(lastGlance(4, 8)).toBe(8);
    expect(lastGlance(1, 0.9)).toBe(0);
    expect(isShowing(5, 4.4, 2)).toBe(true);
    expect(isShowing(4, 4.4, 2)).toBe(false);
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
    const row = lab.getByRole("listitem").filter({ hasText: "한 번 판단할 때마다 1장" });
    await expect(row).toContainText("놓쳤어요");
    await lab.getByRole("slider", { name: /알림이 떠 있는 시간/ }).fill("4");
    await expect(row).toContainText("봤어요");
    await expect(row).toContainText("놓칠 확률 0%");
  });

  test("재생하면 시각이 끝까지 가고 다시 재생할 수 있다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: "화면을 보는 간격과 놓치는 알림" });
    const now = lab.getByRole("slider", { name: /지금 시각/ });
    await now.fill("11");
    await lab.getByRole("button", { name: "재생" }).click();
    await expect(now).toHaveValue("12");
    await expect(lab.getByRole("button", { name: "재생" })).toBeVisible();
    await expect(lab.getByRole("listitem").filter({ hasText: "실제 화면" })).toContainText("알림이 없어요");
  });

  test("장면은 펼친 단계를 따라가고, 버튼은 단계를 펼친다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const stage = page.getByRole("group", { name: "클릭 한 번을 그림으로 보기" });
    const steps = page.getByRole("figure", { name: /오픈소스 3종이/ }).locator("details");
    await expect(stage).toContainText("1/9");
    await expect(stage.getByRole("button", { name: "이전 단계" })).toHaveAttribute("aria-disabled", "true");
    await steps.nth(7).locator("summary").click();
    await expect(stage).toContainText("8/9앱이 클릭해요");
    await stage.getByRole("button", { name: "다음 단계" }).click();
    await expect(steps.nth(8)).toHaveAttribute("open", "");
    // 끝에 닿아도 버튼이 초점을 잃지 않고, 더 눌러도 그대로다
    await expect(stage.getByRole("button", { name: "다음 단계" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(stage).toContainText("9/9");
    // 끝에서 재생하면 처음으로 돌아가 다음 단계로 넘어간다
    await stage.getByRole("button", { name: "재생" }).click();
    await expect(stage).toContainText("1/9");
    await expect(stage).toContainText("2/9", { timeout: 8000 });
    // 단계를 직접 누르면 재생이 멈춘다
    await steps.nth(4).locator("summary").click();
    await expect(stage).toContainText("5/9");
    await expect(stage.getByRole("button", { name: "재생" })).toBeVisible();
    diag.assertClean("장면");
  });

  test("제품을 고르면 화면이 가는 길과 사실이 바뀐다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lineup = page.getByRole("figure", { name: "프로그램마다 내 화면이 가는 길" });
    const local = lineup.getByRole("radio", { name: "내 컴퓨터의 모델" });
    await expect(local).toBeDisabled();
    await expect(lineup).toContainText("끊기지 않는 영상");
    await lineup.getByText("Freefall", { exact: true }).click();
    await expect(lineup).toContainText("버튼 목록 최대 150개");
    await lineup.getByText("내 컴퓨터의 모델").click();
    await expect(local).toBeChecked();
    await expect(lineup).toContainText("하나라도 외부에 두면");
    // 로컬 모델이 없는 제품으로 돌아가면 외부로 표시한다
    await lineup.getByText("Skydive", { exact: true }).click();
    await expect(local).not.toBeChecked();
  });

  test("제품 로고는 지금 화면 밝기에 맞는 한 벌만 보인다", async ({ page }) => {
    await page.goto(POST);
    const logos = page.getByRole("figure", { name: "프로그램마다 내 화면이 가는 길" }).locator("img:visible");
    await expect(logos).toHaveCount(4);
    for (const img of await logos.all()) {
      expect(await img.evaluate((el: HTMLImageElement) => el.decode().then(() => el.naturalWidth))).toBeGreaterThan(0);
    }
  });

  test("승인 시험은 이름과 설정에 따라 결과가 갈린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: "승인 창이 숨은 지시를 막는지 시험하기" });
    await expect(lab).toContainText("묻지 않고 실행돼요");
    await lab.getByRole("group", { name: "공격자가 붙인 버튼 이름" }).getByText("파일 보내기").click();
    await expect(lab).toContainText("내가 막을 수 있어요");
    await lab.getByText("연습만 하기").click();
    await expect(lab).toContainText("실행되지 않아요");
  });
});
