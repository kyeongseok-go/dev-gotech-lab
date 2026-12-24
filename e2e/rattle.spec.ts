/** Rattle 해설 글: 테스트가 본 칸, 계약 고르기, 믿어야 하는 층 */
import {
  addTests, AVERAGES, CANDIDATES, CELL_COUNT, findBreach, FIRST_TESTS, isReallyMax, runTest, sampleTests, trueAverage, wrongCells,
} from "../src/lib/rattle";
import { TRUST_BASE, TRUST_LAYERS } from "../src/lib/rattle-trust";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/rattle-tests-vs-proofs-explained";
const COVERAGE = "테스트가 확인한 칸과 확인하지 않은 칸";
const CONTRACT = "계약을 바꾸면 어떤 구현이 통과하는지 확인하기";
const TRUST = "Rattle의 증명이 닿는 층과 믿어야 하는 층";
const [common, halves, fixed] = AVERAGES;

test.describe("Rattle 도판의 계산", () => {
  test("흔한 평균 코드는 합이 256 이상인 칸에서 모두 틀린다", () => {
    const wrong = wrongCells(common.run);
    let overflowing = 0;
    for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) if (a + b >= 256) overflowing++;
    expect(wrong).toHaveLength(overflowing);
    expect(wrong).toHaveLength(32_640);
    expect(common.run(200, 100)).toBe(22);
    expect(trueAverage(200, 100)).toBe(150);
  });

  test("먼저 나눈 코드는 둘 다 홀수일 때, 고친 코드는 한 번도 틀리지 않는다", () => {
    const wrong = wrongCells(halves.run);
    expect(wrong).toHaveLength(128 * 128);
    expect(wrong.every((cell) => Math.floor(cell / 256) % 2 === 1 && cell % 2 === 1)).toBe(true);
    expect(wrongCells(fixed.run)).toHaveLength(0);
  });

  test("처음 테스트 세 개는 틀린 코드도 모두 통과한다", () => {
    for (const { run } of AVERAGES) for (const input of FIRST_TESTS) expect(runTest(run, input).isPass).toBe(true);
  });

  test("작은 수만 고르면 흔한 코드의 버그를 만나지 못한다", () => {
    const seeds = Array.from({ length: 200 }, (_, i) => i + 1);
    const isWrong = (input: (typeof FIRST_TESTS)[number]) => !runTest(common.run, input).isPass;
    const small = seeds.flatMap((seed) => sampleTests(seed, 20, 128));
    expect(small.every((input) => input.every((n) => Number.isInteger(n) && n >= 0 && n < 128))).toBe(true);
    expect(small.some(isWrong)).toBe(false);
    // 아무 수나 고르면 어느 씨앗에서도 스무 개 안에 걸린다
    expect(seeds.every((seed) => sampleTests(seed, 20, 256).some(isWrong))).toBe(true);
  });

  test("이미 본 칸은 다시 세지 않고 원래 목록도 바꾸지 않는다", () => {
    expect(addTests(FIRST_TESTS, [[10, 20], [1, 2]])).toHaveLength(4);
    expect(FIRST_TESTS).toHaveLength(3);
  });

  test("약속 하나로는 틀린 구현이 통과하고, 둘을 더하면 큰 값만 남는다", () => {
    const passing = (picked: Parameters<typeof findBreach>[1]) => CANDIDATES.filter(({ run }) => !findBreach(run, picked)).map(({ name }) => name);
    expect(passing([])).toHaveLength(CANDIDATES.length);
    expect(passing(["either"])).toEqual(["큰 값", "작은 값", "늘 앞의 값"]);
    expect(passing(["atLeast"])).toEqual(["큰 값", "늘 255"]);
    expect(passing(["either", "atLeast"])).toEqual(["큰 값"]);
    expect(CANDIDATES.filter(({ run }) => isReallyMax(run)).map(({ name }) => name)).toEqual(["큰 값"]);
    expect(CELL_COUNT).toBe(65_536);
  });
});

test.describe("Rattle 도판", () => {
  test("키보드로 테스트를 더하고, 모든 칸을 보면 반례가 드러난다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: COVERAGE });
    const status = lab.getByRole("status");
    await expect(status).toContainText("테스트 3개 모두 통과");
    await expect(status).toContainText("65,533칸");
    await lab.getByRole("button", { name: "작은 수 20개" }).press("Enter");
    await expect(status).toContainText("테스트 23개 모두 통과");
    await lab.getByRole("button", { name: "아무 수 20개" }).press("Enter");
    await expect(status).toContainText(/테스트 4\d개 중 \d+개 실패/);
    await lab.getByRole("radio", { name: "모든 칸" }).check({ force: true });
    await expect(status).toContainText("32,640칸이 틀려요");
    await expect(status).toContainText("avg(1, 255)");
    await lab.getByRole("radio", { name: "고친 코드" }).check({ force: true });
    await expect(status).toContainText("틀린 칸이 없어요");
    diag.assertClean("테스트 도판");
  });

  test("고른 값과 지도를 누른 자리가 테스트가 된다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: COVERAGE });
    const status = lab.getByRole("status");
    await lab.getByRole("slider", { name: "a" }).fill("200");
    await lab.getByRole("slider", { name: "b" }).fill("100");
    await lab.getByRole("button", { name: "이 입력으로 테스트" }).click();
    await expect(status).toContainText("테스트 4개 중 1개 실패");
    await expect(status).toContainText("avg(200, 100) = 22");
    await lab.getByRole("button", { name: "처음으로" }).click();
    await expect(status).toContainText("테스트 3개 모두 통과");
    const map = lab.locator("canvas");
    const box = await map.boundingBox();
    if (!box) throw new Error("지도가 보이지 않습니다");
    // 오른쪽 위 구석: a 와 b 가 모두 크다
    await map.click({ position: { x: box.width * 0.9, y: box.height * 0.1 } });
    await expect(status).toContainText("1개 실패");
    // 모든 칸을 보는 중에도 방금 찍은 결과를 알려 준다
    await lab.getByRole("radio", { name: "모든 칸" }).check({ force: true });
    await lab.getByRole("slider", { name: "a" }).fill("200");
    await lab.getByRole("slider", { name: "b" }).fill("100");
    await lab.getByRole("button", { name: "이 입력으로 테스트" }).click();
    await expect(status).toContainText("방금 찍은 avg(200, 100) = 22");
  });

  test("글을 읽다가 테마를 바꾸면 지도도 새 색으로 다시 그린다", async ({ page }) => {
    // 틀린 칸 (200, 200) 의 색. addInitScript 를 쓰지 않아 새로고침해도 바꾼 테마가 남는다
    const wrongColor = async () => {
      const lab = page.getByRole("figure", { name: COVERAGE });
      await lab.getByRole("radio", { name: "모든 칸" }).check({ force: true });
      await expect(lab.getByRole("status")).toContainText("32,640칸");
      return lab.locator("canvas").evaluate((canvas: HTMLCanvasElement) => canvas.getContext("2d")!.getImageData(400, 110, 1, 1).data.join());
    };
    await page.goto(POST);
    await waitForHydration(page);
    const before = await wrongColor();
    await page.getByRole("button", { name: /모드로 전환/ }).first().click();
    await expect.poll(wrongColor).not.toBe(before);
    const switched = await wrongColor();
    await page.reload();
    await waitForHydration(page);
    expect(await wrongColor()).toBe(switched);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`지도의 픽셀이 실제 계산과 같다 (${theme})`, async ({ page }) => {
      await presetTheme(page, theme);
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: COVERAGE });
      await lab.getByRole("radio", { name: "모든 칸" }).check({ force: true });
      await expect(lab.getByRole("status")).toContainText("32,640칸");
      const differs = await lab.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
        const at = (a: number, b: number) => canvas.getContext("2d")!.getImageData(a * 2, (255 - b) * 2, 1, 1).data.join();
        return { wrongIsAlike: at(200, 200) === at(250, 10), rightDiffers: at(200, 200) !== at(40, 200), edge: at(200, 55) !== at(200, 56) };
      });
      expect(differs).toEqual({ wrongIsAlike: true, rightDiffers: true, edge: true });
    });
  }

  test("약속을 바꾸면 통과하는 구현이 달라진다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: CONTRACT });
    const status = lab.getByRole("status");
    const row = (name: string) => lab.getByRole("listitem").filter({ hasText: name });
    await expect(status).toContainText("틀린 구현 2개");
    await expect(row("작은 값")).toContainText("틀렸는데 통과");
    await lab.getByRole("checkbox", { name: "결과는 둘보다 작지 않음" }).focus();
    await page.keyboard.press("Space");
    await expect(status).toContainText("큰 값만 남았어요");
    await expect(row("작은 값")).toContainText("x=0, y=1");
    await lab.getByRole("checkbox", { name: "결과는 둘 중 하나" }).focus();
    await page.keyboard.press("Space");
    await expect(row("늘 255")).toContainText("틀렸는데 통과");
    // 약속을 모두 끈 상태
    await lab.getByRole("checkbox", { name: "결과는 둘보다 작지 않음" }).focus();
    await page.keyboard.press("Space");
    await expect(status).toContainText("약속이 없으니 무엇이든 통과해요");
    await expect(status).not.toContainText("약속을 정말로 지켰어요");
    await expect(lab).toContainText("실제 검증기는 반례를 찾아서가 아니라 증명을 확인하지 못해서 거절해요");
  });

  test("닫힌 층은 증명됨으로도 믿는 것으로도 읽히지 않는다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: TRUST });
    await expect(lab).toContainText("물음표는 아직 열지 않은 층");
    const lookOf = (name: string) => lab.locator("details").filter({ has: page.locator("summary").getByText(name, { exact: true }) })
      .locator(".trust-rail").evaluate((el) => {
        const { borderLeftWidth, borderLeftStyle } = getComputedStyle(el);
        // 굵기가 0 이면 모양이 solid 여도 보이지 않는다
        return { line: borderLeftWidth === "0px" ? "none" : borderLeftStyle, mark: getComputedStyle(el, "::before").content };
      });
    const layers = [...TRUST_LAYERS, TRUST_BASE].slice(1);
    for (const { name } of layers) expect(await lookOf(name), name).toEqual({ line: "none", mark: '"?"' });
    await lab.locator("details").evaluateAll((all: HTMLDetailsElement[]) => all.forEach((el) => { el.open = true; }));
    for (const { name, isProved } of layers) expect(await lookOf(name), name).toEqual({ line: isProved ? "solid" : "dashed", mark: "none" });
  });

  test("실행 파일 층은 검증되지 않은 컴파일러 실행 파일도 알린다", async ({ page }) => {
    await page.goto(POST);
    const layer = page.getByRole("figure", { name: TRUST }).locator("details").nth(2);
    await layer.locator("summary").click();
    await expect(layer).toContainText("내가 돌리는 컴파일러 실행 파일은 검증되지 않아서 믿어야 해요");
  });

  test("층을 누르면 증명됨과 믿는 것이 갈리고 원문이 나온다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: TRUST });
    for (const { name, isProved, quote } of [...TRUST_LAYERS, TRUST_BASE]) {
      const layer = lab.locator("details").filter({ has: page.locator("summary").getByText(name, { exact: true }) });
      if (!(await layer.evaluate((el: HTMLDetailsElement) => el.open))) {
        await layer.locator("summary").focus();
        await page.keyboard.press("Enter");
      }
      await expect(layer.getByText(isProved ? "증명됨" : "믿는 것", { exact: true })).toBeVisible();
      await expect(layer.getByText(quote)).toBeVisible();
    }
  });

  test("움직임을 줄이면 지도와 도장이 바로 멈춘 상태로 나온다", async ({ page }) => {
    const moving = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.getByRole("figure", { name: COVERAGE }).evaluate(async (el) => {
        [...el.querySelectorAll<HTMLInputElement>("input[type=radio]")].at(-1)?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a instanceof CSSAnimation).length;
      });
    };
    expect(await moving("no-preference")).toBeGreaterThan(0);
    expect(await moving("reduce")).toBe(0);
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
        // 결과가 다 드러난 상태도 본다
        await page.getByRole("figure", { name: COVERAGE }).getByRole("radio", { name: "모든 칸" }).check({ force: true });
        await page.getByRole("figure", { name: TRUST }).locator("details").evaluateAll((all: HTMLDetailsElement[]) => all.forEach((el) => { el.open = true; }));
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림과 글만으로 세 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const coverage = page.getByRole("figure", { name: COVERAGE });
    // getByText 는 noscript 안쪽을 찾지 않아서 요소를 직접 집는다
    await expect(coverage.locator("noscript svg")).toBeVisible();
    await expect(coverage.locator("noscript p")).toContainText("32,640칸");
    await expect(coverage.locator("canvas")).toBeHidden();
    const contract = page.getByRole("figure", { name: CONTRACT });
    await expect(contract).toContainText("틀렸는데 통과");
    await expect(contract.locator("noscript p")).toBeVisible();
    await expect(contract.locator("noscript p")).toContainText("둘 다 요구하면 큰 값만 통과해요");
    const last = page.getByRole("figure", { name: TRUST }).locator("details").last();
    await last.locator("summary").click();
    await expect(last.getByText(TRUST_BASE.quote)).toBeVisible();
  });
});

test("도판 코드는 이 글에서만 내려받는다", async ({ page }) => {
  const scriptsOf = async (path: string) => {
    const urls = new Set<string>();
    page.on("response", (res) => { if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) urls.add(res.url()); });
    await page.goto(path);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    const bodies = await Promise.all([...urls].map((url) => page.request.get(url).then((res) => res.text())));
    page.removeAllListeners("response");
    return bodies.join("\n");
  };
  const other = await scriptsOf("/blog/hello-world");
  const own = await scriptsOf(POST);
  // 앞은 계약 도판, 뒤는 테스트 도판에만 있는 글
  for (const marker of ["wrapping_add", "이 입력으로 테스트"]) {
    expect(other).not.toContain(marker);
    expect(own).toContain(marker);
  }
});
