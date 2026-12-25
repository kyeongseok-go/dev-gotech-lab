/** 스킬 안전 해설 글: 설치 뒤에 이어지는 일, 수상한 줄 찾기 */
import { CHAIN, MANUAL, spotResult, SUSPECT_COUNT } from "../src/lib/skill-safety";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/agent-skill-safety-checklist";
const CHAIN_FIGURE = "스킬 하나를 깔면 이어지는 일";
const SPOT_FIGURE = "지어낸 스킬 설명서에서 수상한 줄 찾기";

test.describe("스킬 도판 자료", () => {
  test("순위에서 시작해 바깥에서 끝나고, 앞 단계가 끝난 곳에서 다음이 이어진다", () => {
    expect(CHAIN[0].from).toBe("list");
    expect(CHAIN.at(-1)?.to).toBe("outside");
    for (const [i, step] of CHAIN.entries()) {
      if (i > 0) expect([CHAIN[i - 1].from, CHAIN[i - 1].to], step.title).toContain(step.from);
    }
  });

  test("마지막 단계만 되돌릴 수 없다", () => {
    expect(CHAIN.map(({ isTooLate }) => isTooLate)).toEqual([false, false, false, false, false, true]);
  });

  test("찾은 수는 수상한 줄만 세고, 괜찮은 줄은 따로 센다", () => {
    const suspects = MANUAL.flatMap(({ isSuspect }, i) => (isSuspect ? [i] : []));
    const fine = MANUAL.flatMap(({ isSuspect }, i) => (isSuspect ? [] : [i]));
    expect(suspects).toHaveLength(SUSPECT_COUNT);
    expect(fine.length).toBeGreaterThan(0);
    expect(spotResult([])).toEqual({ found: 0, isDone: false });
    expect(spotResult(fine)).toEqual({ found: 0, isDone: false });
    expect(spotResult([suspects[0], fine[0]])).toEqual({ found: 1, isDone: false });
    expect(spotResult(suspects)).toEqual({ found: SUSPECT_COUNT, isDone: true });
  });

  test("지어낸 설명서에 실제 주소나 내려받는 명령이 없다", () => {
    for (const { text } of MANUAL) expect(text).not.toMatch(/https?:|www\.|curl|wget|powershell|surge|base64/i);
  });
});

test.describe("스킬 도판", () => {
  test("키보드로 끝까지 넘기고, 끝에서도 초점을 잃지 않는다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: CHAIN_FIGURE });
    const next = lab.getByRole("button", { name: "다음 단계" });
    await expect(lab.getByRole("button", { name: "이전 단계" })).toHaveAttribute("aria-disabled", "true");
    await next.focus();
    for (const [i, { title, body }] of CHAIN.entries()) {
      await expect(lab).toContainText(`${i + 1}/${CHAIN.length}`);
      await expect(lab.getByRole("status")).toContainText(title);
      await expect(lab.getByRole("status")).toContainText(body);
      await page.keyboard.press("Enter");
    }
    await expect(lab).toContainText(`${CHAIN.length}/${CHAIN.length}`);
    await expect(next).toBeFocused();
    // 뒤로 가면 앞 단계가 나오고 멈춤도 풀린다
    await lab.getByRole("button", { name: "여기서 멈추기" }).click();
    await lab.getByRole("button", { name: "이전 단계" }).click();
    await expect(lab.getByRole("status")).toContainText(CHAIN[CHAIN.length - 2].title);
    await expect(lab.getByRole("button", { name: "여기서 멈추기" })).toHaveAttribute("aria-pressed", "false");
    diag.assertClean("스킬 단계 도판");
  });

  test("멈추면 그때까지 남은 일이 나오고, 단계를 옮기면 풀린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: CHAIN_FIGURE });
    const stop = lab.getByRole("button", { name: "여기서 멈추기" });
    for (const [i, { left, how, isTooLate }] of CHAIN.entries()) {
      await expect(stop).toHaveAttribute("aria-pressed", "false");
      await stop.click();
      await expect(stop).toHaveAttribute("aria-pressed", "true");
      await expect(lab.getByRole("status")).toContainText(left);
      await expect(lab.getByRole("status")).toContainText(how);
      await expect(lab.locator(".chain-gate")).toHaveCount(isTooLate ? 0 : 1);
      if (i < CHAIN.length - 1) await lab.getByRole("button", { name: "다음 단계" }).click();
    }
  });

  test("줄을 누르면 까닭이 나오고, 다 찾으면 알려 준다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: SPOT_FIGURE });
    const status = lab.getByRole("status");
    await expect(lab).toContainText("지어낸 예시");
    await expect(status).toContainText(`${SUSPECT_COUNT}개 가운데 0개`);
    for (const { text, why, isSuspect } of MANUAL) {
      await expect(lab.getByText(why)).toHaveCount(0);
      const line = lab.getByRole("button", { name: text });
      await line.focus();
      await page.keyboard.press("Enter");
      await expect(line).toHaveAttribute("aria-expanded", "true");
      const item = lab.getByRole("listitem").filter({ hasText: why });
      await expect(item).toContainText(isSuspect ? "수상해요" : "괜찮아요");
      // 다시 누르면 닫히지만 찾은 것으로는 남는다
      await page.keyboard.press("Enter");
      await expect(line).toHaveAttribute("aria-expanded", "false");
    }
    await expect(status).toContainText("모두 찾았어요");
    await lab.getByRole("button", { name: "처음으로" }).click();
    await expect(status).toContainText("0개");
    await lab.getByRole("button", { name: "정답 모두 보기" }).click();
    for (const { why } of MANUAL) await expect(lab.getByText(why)).toBeVisible();
    // 정답을 펼친 것은 찾은 것으로 세지 않는다
    await expect(status).toContainText("0개");
    await expect(status).not.toContainText("모두 찾았어요");
  });

  test("움직임을 줄이면 멈춘 그림으로 보여 준다", async ({ page }) => {
    const movingAfterNext = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.getByRole("figure", { name: CHAIN_FIGURE }).evaluate(async (el) => {
        el.querySelector<HTMLButtonElement>('[aria-label="다음 단계"]')?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const running = el.getAnimations({ subtree: true }).filter((a) => a.playState === "running");
        return { all: running.length, packet: running.filter((a) => a instanceof CSSAnimation && a.animationName === "errand-go").length };
      });
    };
    expect((await movingAfterNext("no-preference")).packet).toBe(1);
    expect(await movingAfterNext("reduce")).toEqual({ all: 0, packet: 0 });
  });

  test("기준 날짜와 두 원문, 주제를 알게 된 영상이 글에 있다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    await expect(prose).toContainText("12월 25일");
    await expect(prose).not.toContainText("**");
    for (const href of ["https://research.jfrog.com/post/leaderboardcoup", "https://vercel.com/kb/bulletin/", "https://www.youtube.com/watch?v=wfRYaCn9-cE"]) {
      await expect(prose.locator(`a[href^="${href}"]`).first()).toBeVisible();
    }
  });

  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
        // 결과가 다 드러난 상태도 본다
        await page.getByRole("figure", { name: CHAIN_FIGURE }).getByRole("button", { name: "여기서 멈추기" }).click();
        // 마우스가 눌린 단추 위에 있을 때도 글자가 읽혀야 한다
        expect(await seriousA11yViolations(page)).toEqual([]);
        await page.getByRole("figure", { name: SPOT_FIGURE }).getByRole("button", { name: "정답 모두 보기" }).click();
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("글만으로 두 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    // noscript 는 요소 자체의 글이 비어 보여서 안쪽 항목을 직접 집는다
    const steps = page.getByRole("figure", { name: CHAIN_FIGURE }).locator("noscript li");
    await expect(steps).toHaveCount(CHAIN.length);
    for (const [i, { title, left }] of CHAIN.entries()) {
      await expect(steps.nth(i)).toBeVisible();
      await expect(steps.nth(i)).toContainText(title);
      await expect(steps.nth(i)).toContainText(left);
    }
    const spot = page.getByRole("figure", { name: SPOT_FIGURE });
    const answers = spot.locator("noscript li");
    await expect(answers).toHaveCount(MANUAL.length);
    for (const [i, { text, why }] of MANUAL.entries()) {
      await expect(answers.nth(i)).toContainText(text);
      await expect(answers.nth(i)).toContainText(why);
    }
    // 눌러도 반응이 없는 단추를 남기지 않는다
    for (const lab of [page.getByRole("figure", { name: CHAIN_FIGURE }), spot]) await expect(lab.getByRole("button")).toHaveCount(0);
  });
});
