/** 스킬 효과 해설 글: 실험 막대와 스킬이 열리기까지의 길 */
import { barShare, SCENES, STOPS, TRIALS, trialRows } from "../src/lib/skill-effect";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/do-agent-skills-help-explained";
const CHART = "실험과 조건을 고르면 바뀌는 막대";
const PATH = "스킬이 열리고 도움이 되기까지의 네 단계";
const viewOf = (trial: string, view: string) => {
  const found = TRIALS.find(({ id }) => id === trial)?.views.find(({ id }) => id === view);
  if (!found) throw new Error(`${trial}/${view} 가 없습니다`);
  return found;
};
const numbersOf = (trial: string, view: string) => viewOf(trial, view).bars.map(({ value }) => value);

test.describe("실험 숫자", () => {
  test("원문에서 확인한 값 그대로다", () => {
    expect(numbersOf("vercel", "pass")).toEqual([53, 53, 79, 100]);
    expect(numbersOf("vercel", "open")).toEqual([100 - 56, 95]);
    expect(numbersOf("bench", "average")).toEqual([76.59, 76.93]);
    expect(numbersOf("bench", "verdict")).toEqual([4, 92, 2]);
    expect(numbersOf("bench", "extremes")).toEqual([59.61, 77.3, 83.2, 66.24]);
    expect(numbersOf("bench", "first")).toEqual([89.8, 91]);
    expect(numbersOf("acumen", "pass")).toEqual([54, 59, 57, 93, 62]);
    expect(numbersOf("acumen", "open")).toEqual([45, 46, 85, 56]);
    expect(numbersOf("acumen", "models")).toEqual([15, 81, 24, 71]);
  });

  test("막대 길이는 0에서 시작하는 축에 비례한다", () => {
    for (const { views } of TRIALS) for (const view of views) for (const bar of view.bars) {
      expect(barShare(bar, view)).toBeCloseTo((bar.value / view.max) * 100);
      expect(bar.value).toBeLessThanOrEqual(view.max);
      expect(bar.text).toContain(String(bar.value));
    }
  });

  test("판정을 모두 더하면 스킬 98개이고, 표에는 모든 막대가 있다", () => {
    expect(numbersOf("bench", "verdict").reduce((sum, n) => sum + n, 0)).toBe(98);
    expect(trialRows()).toHaveLength(TRIALS.flatMap(({ views }) => views.flatMap(({ bars }) => bars)).length);
  });
});

test.describe("스킬 효과 도판", () => {
  test("실험과 조건을 고르면 막대와 설명이 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: CHART });
    for (const trial of TRIALS) {
      await lab.getByRole("radio", { name: trial.name }).check({ force: true });
      await expect(lab.locator(".trial-setup")).toContainText(trial.setup);
      for (const view of trial.views) {
        await lab.getByRole("radio", { name: view.label }).check({ force: true });
        await expect(lab.getByRole("status")).toContainText(view.title);
        const bars = lab.locator(".trial-bar");
        await expect(bars).toHaveCount(view.bars.length);
        for (const [i, bar] of view.bars.entries()) {
          await expect(bars.nth(i)).toContainText(bar.label);
          await expect(bars.nth(i)).toContainText(bar.text);
        }
      }
    }
    diag.assertClean("실험 막대");
  });

  test("그려진 막대의 길이가 실제 값과 같다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: CHART });
    for (const [trial, view] of [["acumen", "pass"], ["bench", "verdict"]]) {
      await lab.getByRole("radio", { name: TRIALS.find(({ id }) => id === trial)!.name }).check({ force: true });
      const picked = viewOf(trial, view);
      await lab.getByRole("radio", { name: picked.label }).check({ force: true });
      await expect(lab.getByRole("status")).toContainText(picked.title);
      const shares = await lab.locator(".trial-track").evaluateAll((tracks) => tracks.map((track) => {
        const fill = track.querySelector(".trial-fill")!.getBoundingClientRect();
        const box = track.getBoundingClientRect();
        return { start: fill.left - box.left, share: (fill.width / box.width) * 100 };
      }));
      for (const [i, { start, share }] of shares.entries()) {
        expect(Math.abs(start)).toBeLessThan(1);
        expect(Math.abs(share - barShare(picked.bars[i], picked))).toBeLessThan(0.5);
      }
    }
  });

  test("키보드만으로 실험을 바꾸면 조건은 첫 항목으로 돌아간다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: CHART });
    await lab.getByRole("radio", { name: viewOf("vercel", "open").label }).check({ force: true });
    await lab.getByRole("radio", { name: TRIALS[0].name }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: TRIALS[1].name })).toBeChecked();
    await expect(lab.getByRole("status")).toContainText(TRIALS[1].views[0].title);
  });

  test("스킬 없음은 색이 아니라 빗금으로도 구별된다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: CHART });
    const patternOf = (kind: string) => lab.locator(`.trial-fill[data-kind="${kind}"]`).first().evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(await patternOf("none")).toContain("gradient");
    expect(await patternOf("skill")).toBe("none");
    await expect(lab.locator(".trial-legend")).toContainText("스킬 없음");
  });

  test("막힌 자리를 고르면 어디까지 갔는지 글자로도 갈린다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: PATH });
    for (const scene of SCENES) {
      await lab.getByRole("radio", { name: scene.pick }).check({ force: true });
      await expect(lab.getByRole("status")).toContainText(scene.title);
      const stops = lab.locator(".path-stop");
      await expect(stops).toHaveCount(STOPS.length);
      for (let i = 0; i < STOPS.length; i++) {
        const word = scene.blockedAt === null || i < scene.blockedAt ? "지나감" : i === scene.blockedAt ? "여기서 막힘" : "못 감";
        await expect(stops.nth(i)).toContainText(word);
      }
    }
    diag.assertClean("스킬이 열리는 길");
  });

  test("움직임을 줄이면 바로 멈춘 상태로 나온다", async ({ page }) => {
    const moving = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.evaluate(async (names) => {
        const figures = names.map((name) => document.querySelector<HTMLElement>(`figure[aria-label="${name}"]`)!);
        figures.forEach((el) => [...el.querySelectorAll<HTMLInputElement>("input[type=radio]")].at(-1)?.click());
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return figures.map((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a instanceof CSSAnimation).length);
      }, [CHART, PATH]);
    };
    for (const count of await moving("no-preference")) expect(count).toBeGreaterThan(0);
    expect(await moving("reduce")).toEqual([0, 0]);
  });

  test("굵은 글씨 기호가 본문에 그대로 남지 않는다", async ({ page }) => {
    await page.goto(POST);
    await expect(page.locator(".lab-prose")).not.toContainText("**");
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
        // 막대가 가장 많은 실험과 펼친 표도 본다
        const lab = page.getByRole("figure", { name: CHART });
        await lab.getByRole("radio", { name: TRIALS[2].name }).check({ force: true });
        await lab.locator("details").evaluate((el: HTMLDetailsElement) => { el.open = true; });
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("표와 글만으로 두 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const chart = page.getByRole("figure", { name: CHART });
    await expect(chart.locator("fieldset").first()).toBeHidden();
    await chart.locator("summary").click();
    for (const { label, text } of trialRows()) {
      await expect(chart.locator("tbody tr").filter({ hasText: label }).filter({ hasText: text }).first()).toBeVisible();
    }
    const path = page.getByRole("figure", { name: PATH });
    // noscript 자체는 글자가 빈 것으로 읽혀서 안쪽 요소를 집는다
    for (const [i, { title }] of SCENES.entries()) {
      await expect(path.locator("noscript li").nth(i)).toBeVisible();
      await expect(path.locator("noscript li").nth(i)).toContainText(title);
    }
  });
});

test("도판 코드는 이 글에서만 내려받는다", async ({ page }) => {
  const scriptsOf = async (url: string) => {
    const urls = new Set<string>();
    page.on("response", (res) => { if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) urls.add(res.url()); });
    await page.goto(url);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    const bodies = await Promise.all([...urls].map((src) => page.request.get(src).then((res) => res.text())));
    page.removeAllListeners("response");
    return bodies.join("\n");
  };
  const other = await scriptsOf("/blog/hello-world");
  const own = await scriptsOf(POST);
  for (const marker of ["실험 고르기", "막힌 자리 고르기"]) {
    expect(other).not.toContain(marker);
    expect(own).toContain(marker);
  }
});
