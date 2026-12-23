/** 피클 해설 글 — 부탁이 흘러가는 무대, 누구에게 보이나, 언제 다시 묻나 */
import { consentOf, ERRANDS, linksOf, PLACES, secretStepsOf, SIGHTS } from "../src/lib/pickle";
import { expect, horizontalOverflow, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/pickle-ai-agent-explained";
const STAGE = "피클에게 맡긴 일이 흘러가는 길";
const SEES = "내 정보가 누구에게 보이는지 확인하기";
const CONSENT = "결제 금액이 바뀌면 다시 묻는지 확인하기";

test.describe("피클 자료", () => {
  test("부탁마다 나에게서 시작해 나에게서 끝난다", () => {
    for (const { steps } of ERRANDS) {
      expect(steps[0].from).toBe("phone");
      expect(steps.at(-1)?.to).toBe("phone");
      for (const { from, to } of steps) {
        expect(from).not.toBe(to);
        expect(PLACES[from] && PLACES[to]).toBeTruthy();
      }
    }
  });

  test("비밀 값은 모델에게 가지 않는다", () => {
    for (const errand of ERRANDS) {
      for (const step of secretStepsOf(errand)) expect(step.to).not.toBe("model");
    }
  });

  test("같은 길을 오가면 선은 하나만 그린다", () => {
    const links = linksOf(ERRANDS[0]);
    expect(new Set(links.map(([a, b]) => [a, b].sort().join("-"))).size).toBe(links.length);
  });

  test("동의한 범위를 넘거나 내용이 바뀌면 다시 묻는다", () => {
    expect(consentOf(25_000, 31_000, false)).toEqual({ asks: true, extra: 6_000 });
    expect(consentOf(25_000, 25_000, false)).toEqual({ asks: false, extra: 0 });
    expect(consentOf(25_000, 22_000, false)).toEqual({ asks: false, extra: 0 });
    expect(consentOf(25_000, 22_000, true)).toEqual({ asks: true, extra: 0 });
  });

  test("정보마다 세 곳의 상태가 모두 있다", () => {
    for (const { views } of SIGHTS) expect(Object.keys(views).sort()).toEqual(["company", "me", "model"]);
  });
});

test.describe("피클 도판", () => {
  test("부탁을 고르면 길이 바뀌고 단계를 넘길 수 있다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const stage = page.getByRole("figure", { name: STAGE });
    await expect(stage).toContainText("1/6");
    const prev = stage.getByRole("button", { name: "이전 단계" });
    const next = stage.getByRole("button", { name: "다음 단계" });
    await expect(prev).toHaveAttribute("aria-disabled", "true");
    await next.click();
    await next.click();
    await expect(stage).toContainText("원격 브라우저가 열려요");
    // 다른 부탁을 고르면 처음부터 다시 본다
    await stage.getByText("식당에 전화하기").click();
    await expect(stage).toContainText("1/6");
    await next.click();
    await next.click();
    await expect(stage).toContainText("회사 번호로 걸어요");
    // 끝에 닿아도 초점을 잃지 않는다
    await next.click();
    await next.click();
    await next.click();
    await expect(stage).toContainText("6/6");
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(stage).toContainText("6/6");
    diag.assertClean("피클 무대");
  });

  test("재생하면 다음 단계로 가고, 끝에서는 처음부터 다시 튼다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const stage = page.getByRole("figure", { name: STAGE });
    await stage.getByRole("button", { name: "재생" }).click();
    await expect(stage).toContainText("2/6", { timeout: 12_000 });
    await stage.getByRole("button", { name: "멈춤" }).click();
    const play = stage.getByRole("button", { name: "재생" });
    await expect(play).toBeVisible();
    for (let i = 0; i < 4; i++) await stage.getByRole("button", { name: "다음 단계" }).click();
    await expect(stage).toContainText("6/6");
    await play.click();
    await expect(stage).toContainText("1/6");
    await expect(stage.getByRole("button", { name: "멈춤" })).toBeVisible();
  });

  test("키보드로 부탁을 고른다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const stage = page.getByRole("figure", { name: STAGE });
    await stage.getByRole("radio").first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(stage.getByRole("radio", { name: "식당에 전화하기" })).toBeChecked();
  });

  test("공식 로고는 화면 밝기에 맞는 한 벌만 보인다", async ({ page }) => {
    await page.goto(POST);
    const logo = page.getByRole("figure", { name: STAGE }).locator("img:visible");
    await expect(logo).toHaveCount(1);
    expect(await logo.evaluate((el: HTMLImageElement) => el.decode().then(() => el.naturalWidth))).toBeGreaterThan(0);
  });

  test("정보를 고르면 세 곳의 눈이 따로 바뀐다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const sees = page.getByRole("figure", { name: SEES });
    const model = sees.getByRole("listitem").filter({ hasText: "AI 모델" });
    const company = sees.getByRole("listitem").filter({ hasText: "피클 회사" });
    await expect(model).toContainText("가려요");
    await expect(company).toContainText("장담 못 해요");
    await sees.getByText("대화와 기억", { exact: true }).click();
    await expect(model).toContainText("보여요");
    await sees.getByText("카드·계정 사용 기록").click();
    await expect(company).toContainText("가려요");
  });

  test("금액과 상품에 따라 다시 묻는지가 갈린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const consent = page.getByRole("figure", { name: CONSENT });
    await expect(consent).toContainText("6,000원");
    await expect(consent).toContainText("다시 물어요");
    await consent.getByRole("slider").fill("25000");
    await expect(consent).toContainText("다시 묻지 않아요");
    await consent.getByText("상품이나 시간이 바뀜").click();
    await expect(consent).toContainText("다시 물어요");
  });

  test("굵은 글씨 기호가 본문에 그대로 남지 않는다", async ({ page }) => {
    await page.goto(POST);
    await expect(page.locator(".lab-prose")).not.toContainText("**");
  });

  test("움직임을 줄이면 멈춘 그림으로 보여 준다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const running = await page.getByRole("figure", { name: STAGE }).evaluate(
      (el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
    );
    expect(running).toBe(0);
  });

  for (const width of [320, 390, 768, 1440]) {
    test(`${width}px 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(POST);
      await waitForHydration(page);
      expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
      expect(await seriousA11yViolations(page)).toEqual([]);
    });
  }
});
