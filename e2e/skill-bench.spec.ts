/** 스킬 셋을 깔아 써 본 글: 과제와 조건을 골라 캡처와 숫자를 견주는 도판 */
import fs from "node:fs";
import path from "node:path";
import { baselineOf, CONDS, costText, RUNS, ratioText, runOf, runsOf, secondsText, shotOf, TASKS } from "../src/lib/skill-bench";
import { brokenImages, expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/trending-agent-skills-hands-on";
const LAB = "과제와 조건을 고르면 바뀌는 화면과 숫자";
const column = <K extends keyof (typeof RUNS)[number]>(key: K) => RUNS.map((run) => run[key]);
const round2 = (value: number) => Math.round(value * 100) / 100;

test.describe("실험 숫자", () => {
  test("기록에서 다시 계산한 값 그대로다", () => {
    expect(column("id")).toEqual(["a1-none-1", "a1-none-2", "a1-gemini-1", "a1-gemini-2", "a1-uupm-1", "a1-uupm-2", "a2-none-1", "a2-gemini-1", "a2-uupm-1"]);
    expect(column("costUsd")).toEqual([0.0934, 0.0939, 0.1602, 0.2122, 0.1919, 0.165, 0.1363, 0.1476, 0.1528]);
    expect(column("seconds")).toEqual([22.1, 23.7, 39.2, 59.9, 45.2, 35.4, 35.7, 35.6, 31.3]);
    expect(column("turns")).toEqual([3, 3, 6, 6, 13, 8, 7, 6, 7]);
    expect(column("fonts")).toEqual([1, 1, 1, 1, 2, 2, 1, 1, 1]);
    expect(column("biggestPx")).toEqual([48, 44.8, 120, 192, 72, 72, 40, 104, 36]);
  });

  test("빵집은 스킬 없는 두 번의 평균이 기준이고, 가계부는 기준이 없다", () => {
    const base = baselineOf("bakery");
    expect(base).not.toBeNull();
    expect(base!.costUsd).toBeCloseTo(0.09365, 5);
    expect(base!.seconds).toBeCloseTo(22.9, 5);
    const mean = (cond: "gemini" | "uupm", key: "costUsd" | "seconds") => runsOf("bakery", cond).reduce((sum, run) => sum + run[key], 0) / 2;
    expect(round2(mean("gemini", "costUsd") / base!.costUsd)).toBe(1.99);
    expect(round2(mean("uupm", "costUsd") / base!.costUsd)).toBe(1.91);
    expect(round2(mean("gemini", "seconds") / base!.seconds)).toBe(2.16);
    expect(round2(mean("uupm", "seconds") / base!.seconds)).toBe(1.76);
    expect(baselineOf("budget")).toBeNull();
    expect(runOf("budget", "none", 1).called).toBe("dataviz");
  });

  test("과제마다 조건 셋이 다 있고, 글자로 옮긴 값에 원래 숫자가 남아 있다", () => {
    for (const task of TASKS) for (const cond of CONDS) {
      const runs = runsOf(task.id, cond.id);
      expect(runs.map(({ round }) => round)).toEqual(task.id === "bakery" ? [1, 2] : [1]);
    }
    expect(costText(runOf("bakery", "gemini", 2))).toBe("$0.212");
    expect(secondsText(runOf("bakery", "gemini", 2))).toBe("60초");
    expect(ratioText(runOf("bakery", "gemini", 2), "costUsd")).toBe("스킬 없음 평균의 2.3배");
    expect(ratioText(runOf("bakery", "none", 1), "costUsd")).toBe("스킬 없음 평균의 1.0배");
    expect(ratioText(runOf("budget", "gemini", 1), "costUsd")).toBe("견줄 기준선이 없어요");
  });

  test("캡처 파일이 모두 있고 적어 둔 크기와 같다", () => {
    for (const run of RUNS) for (const kind of ["desk", "phone"] as const) {
      const shot = shotOf(run, kind);
      const file = path.resolve(__dirname, "..", "public", shot.src.slice(1));
      expect(fs.existsSync(file), shot.src).toBe(true);
      expect(fs.statSync(file).size, `${shot.src} 가 너무 크다`).toBeLessThan(60 * 1024);
      expect([shot.width, shot.height]).toEqual(kind === "desk" ? [960, 600] : [390, 844]);
      expect(shot.alt).toContain(run.round === 2 ? "2회차" : "1회차");
    }
  });
});

test.describe("비교 도판", () => {
  test("과제, 조건, 회차를 고르면 캡처와 숫자가 그 실행의 것으로 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.scrollIntoViewIfNeeded();
    for (const task of TASKS) {
      await lab.getByRole("radio", { name: task.name }).check({ force: true });
      await expect(lab.locator(".bench-order")).toContainText(task.order);
      for (const cond of CONDS) {
        await lab.getByRole("radio", { name: cond.name }).check({ force: true });
        for (const run of runsOf(task.id, cond.id)) {
          if (task.id === "bakery") await lab.getByRole("radio", { name: `${run.round}회차` }).check({ force: true });
          else await expect(lab.getByRole("radio", { name: "2회차" })).toHaveCount(0);
          await expect(lab.locator(".bench-desk img")).toHaveAttribute("src", shotOf(run, "desk").src);
          await expect(lab.locator(".bench-phone img")).toHaveAttribute("src", shotOf(run, "phone").src);
          const numbers = lab.locator(".bench-numbers");
          for (const text of [costText(run), secondsText(run), `${run.fonts}종`, `${run.biggestPx}px`, ratioText(run, "costUsd")]) await expect(numbers).toContainText(text);
          await expect(lab.getByRole("status")).toContainText(run.look);
        }
      }
    }
    expect(await brokenImages(page)).toEqual([]);
    diag.assertClean("비교 도판");
  });

  test("내장 스킬이 끼어든 실행은 기준선이 아니라고 알린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.getByRole("radio", { name: TASKS[1].name }).check({ force: true });
    await expect(lab.getByRole("status")).toContainText("dataviz");
    await expect(lab.locator(".bench-numbers")).toContainText("견줄 기준선이 없어요");
  });

  test("키보드만으로 조건을 옮길 수 있다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.getByRole("radio", { name: CONDS[0].name }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: CONDS[1].name })).toBeChecked();
    await expect(lab.locator(".bench-desk img")).toHaveAttribute("src", shotOf(runOf("bakery", "gemini", 1), "desk").src);
    await page.keyboard.press("Tab");
    await expect(lab.getByRole("radio", { name: "1회차" })).toBeFocused();
  });

  test("움직임을 줄이면 캡처가 바로 바뀐 상태로 나온다", async ({ page }) => {
    const moving = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.evaluate(async (name) => {
        const figure = document.querySelector<HTMLElement>(`figure[aria-label="${name}"]`)!;
        figure.querySelectorAll<HTMLInputElement>("input[type=radio]")[4].click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return figure.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a instanceof CSSAnimation).length;
      }, LAB);
    };
    expect(await moving("no-preference")).toBeGreaterThan(0);
    expect(await moving("reduce")).toBe(0);
  });

  test("굵은 글씨 기호가 본문에 그대로 남지 않는다", async ({ page }) => {
    await page.goto(POST);
    // 코드 블록의 설정값(rules/**)은 원래 별표가 든 글자라 뺀다
    const prose = await page.locator(".lab-prose").evaluate((el) => {
      const copy = el.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("pre").forEach((block) => block.remove());
      return copy.textContent ?? "";
    });
    expect(prose.length).toBeGreaterThan(1000);
    expect(prose).not.toContain("**");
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
        // 이름이 가장 긴 조건과 펼친 표도 본다
        const lab = page.getByRole("figure", { name: LAB });
        await lab.getByRole("radio", { name: CONDS[1].name }).check({ force: true });
        await lab.locator("details").evaluate((el: HTMLDetailsElement) => { el.open = true; });
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("첫 캡처와 모든 숫자의 표가 남는다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.locator("fieldset").first()).toBeHidden();
    await expect(lab.locator(".bench-desk img")).toHaveAttribute("src", shotOf(RUNS[0], "desk").src);
    await lab.locator("summary").click();
    const rows = lab.locator("tbody tr");
    await expect(rows).toHaveCount(RUNS.length);
    for (const [i, run] of RUNS.entries()) {
      await expect(rows.nth(i)).toContainText(costText(run));
      await expect(rows.nth(i)).toContainText(`${run.biggestPx}px`);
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
  expect(other).not.toContain("과제 고르기");
  expect(own).toContain("과제 고르기");
});
