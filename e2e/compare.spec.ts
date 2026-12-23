/** 피클·뮤즈·버드 비교 글 — 무슨 일을 맡길까, 딛고 선 땅, 멈추고 묻는 자리 */
import { ERRANDS, LAND_ORDER, LANDS, REACHES, SERVICE_ORDER, SERVICES, STAGES, standOf, STOP_NAMES, WAY_NAMES } from "../src/lib/compare";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/pickle-muse-bird-compare";
const ERRAND = "맡길 일에 따라 먼저 시도해 볼 서비스 찾기";
const GROUND = "세 서비스가 어디까지 닿는지 그린 지도";
const STOPS = "세 서비스가 멈추고 묻는 자리";

test.describe("비교 자료", () => {
  test("일마다 세 서비스의 길과 근거가 모두 있다", () => {
    for (const { routes, first, why } of ERRANDS) {
      expect(Object.keys(routes).sort()).toEqual([...SERVICE_ORDER].sort());
      for (const { proofs, text } of Object.values(routes)) {
        expect(proofs.length).toBeGreaterThan(0);
        expect(text).not.toBe("");
      }
      expect(first && why).toBeTruthy();
    }
  });

  test("써 봤다는 표시는 글쓴이가 말한 자리에만 붙는다", () => {
    const used = ERRANDS.flatMap(({ name, routes }) => SERVICE_ORDER.filter((s) => routes[s].proofs.includes("used")).map((s) => `${name}/${s}`));
    expect(used).toEqual([
      "네이버에서 장소·상품 찾기/bird",
      "요즘 뜨는 곳 찾기/muse",
      "데이트 코스 짜기/pickle",
      "데이트 코스 짜기/muse",
      "데이트 코스 짜기/bird",
      "한국에서 좀 귀찮은 작업들/pickle",
    ]);
    // 지도는 문서와 보도를 옮긴 그림이라 써 봤다는 표시가 없다
    const onMap = SERVICE_ORDER.flatMap((s) => LAND_ORDER.filter((land) => REACHES[s].lands[land].proofs.includes("used")));
    expect(onMap).toEqual([]);
  });

  test("데이트 코스에서는 한 서비스를 앞세우지 않는다", () => {
    const first = ERRANDS.find(({ name }) => name === "데이트 코스 짜기")?.first ?? "";
    for (const name of Object.values(SERVICES)) expect(first).not.toContain(name);
  });

  test("자기 땅에는 공식 연결로 닿고, 땅이 없는 피클은 따로 선다", () => {
    for (const service of SERVICE_ORDER) {
      const { home, lands } = REACHES[service];
      expect(Object.keys(lands).sort()).toEqual([...LAND_ORDER].sort());
      if (home) expect(lands[home].way).toBe("link");
    }
    const { x, y } = standOf("pickle");
    expect(LAND_ORDER.some((land) => LANDS[land].x === x && LANDS[land].y === y)).toBe(false);
  });

  test("확인하지 못한 길에는 다른 근거를 붙이지 않는다", () => {
    for (const { lands } of Object.values(REACHES)) {
      for (const { way, proofs } of Object.values(lands)) if (way === "unknown") expect(proofs).toEqual(["unknown"]);
    }
  });
});

test.describe("비교 도판", () => {
  test("일을 고르면 세 갈래 길과 먼저 시도해 볼 것이 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: ERRAND });
    for (const { name, routes, first, why } of ERRANDS) {
      await lab.getByText(name, { exact: true }).click();
      await expect(lab.getByRole("radio", { name })).toBeChecked();
      const rows = lab.getByRole("listitem");
      await expect(rows).toHaveCount(3);
      for (const [i, service] of SERVICE_ORDER.entries()) {
        await expect(rows.nth(i)).toContainText(SERVICES[service]);
        await expect(rows.nth(i)).toContainText(WAY_NAMES[routes[service].way]);
        await expect(rows.nth(i)).toContainText(routes[service].text);
      }
      await expect(lab.getByText(why)).toBeVisible();
      await expect(lab.locator(".cmp-first:visible strong")).toHaveText(first);
    }
    diag.assertClean("맡길 일");
  });

  test("서비스를 고르면 지도와 설명이 함께 바뀐다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: GROUND });
    for (const service of SERVICE_ORDER) {
      await lab.getByText(SERVICES[service], { exact: true }).first().click();
      await expect(lab.getByText(REACHES[service].summary)).toBeVisible();
      await expect(lab.locator("svg.cmp-map:visible")).toHaveCount(1);
      const rows = lab.getByRole("listitem");
      await expect(rows).toHaveCount(LAND_ORDER.length);
      for (const [i, land] of LAND_ORDER.entries()) {
        const { way, text } = REACHES[service].lands[land];
        await expect(rows.nth(i)).toContainText(LANDS[land].name);
        await expect(rows.nth(i)).toContainText(WAY_NAMES[way]);
        await expect(rows.nth(i)).toContainText(text);
      }
    }
  });

  test("단계를 고르면 세 서비스가 묻는 방식이 바뀐다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: STOPS });
    for (const { name, stops, note } of STAGES) {
      await lab.getByText(name, { exact: true }).click();
      const rows = lab.getByRole("listitem");
      await expect(rows).toHaveCount(3);
      for (const [i, service] of SERVICE_ORDER.entries()) {
        await expect(rows.nth(i)).toContainText(STOP_NAMES[stops[service].stop]);
        await expect(rows.nth(i)).toContainText(stops[service].text);
      }
      await expect(lab.getByText(note)).toBeVisible();
    }
  });

  test("키보드 화살표로 고르고, 초점이 눈에 보인다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: ERRAND });
    await lab.getByRole("radio").first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(lab.getByRole("radio", { name: ERRANDS[1].name })).toBeChecked();
    await expect(lab.getByText(ERRANDS[1].why)).toBeVisible();
    const outline = await lab.locator("label:has(:focus-visible)").evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe("solid");
  });

  test("고르면 판 전체가 아니라 짧은 요약만 소리로 알린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const live = page.locator(".cmp-lab [aria-live]");
    await expect(live).toHaveCount(3);
    await page.getByRole("figure", { name: ERRAND }).getByText(ERRANDS[2].name, { exact: true }).click();
    const said = await live.first().innerText();
    expect(said).toContain(ERRANDS[2].name);
    expect(said).toContain(ERRANDS[2].first);
    for (const i of [0, 1, 2]) expect((await live.nth(i).innerText()).length).toBeLessThan(80);
  });

  test("고대비 모드에서도 고른 칸이 구별된다", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto(POST);
    await waitForHydration(page);
    for (const name of [ERRAND, GROUND, STOPS]) {
      const colors = await page.getByRole("figure", { name }).locator(".cmp-pick").evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
      expect(colors[0]).not.toBe(colors[1]);
    }
  });

  test("움직임을 줄이면 멈춘 채로 바뀐다", async ({ page }) => {
    const movingAfterPick = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.getByRole("figure", { name: GROUND }).evaluate(async (el) => {
        el.querySelectorAll<HTMLInputElement>("input[type=radio]")[2].click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length;
      });
    };
    expect(await movingAfterPick("no-preference")).toBeGreaterThan(0);
    expect(await movingAfterPick("reduce")).toBe(0);
  });

  test("굵은 글씨 기호가 본문에 그대로 남지 않는다", async ({ page }) => {
    await page.goto(POST);
    await expect(page.locator(".lab-prose")).not.toContainText("**");
  });

  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("모든 판", () => {
  const PANELS = Math.max(ERRANDS.length, SERVICE_ORDER.length, STAGES.length);

  for (const theme of ["light", "dark"] as const) {
    test(`320px ${theme} 에서 어느 칸을 골라도 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
      test.slow();
      await presetTheme(page, theme);
      await page.setViewportSize({ width: 320, height: 844 });
      await page.goto(POST);
      await waitForHydration(page);
      // 세 도판의 i 번째 칸을 함께 골라 한 번에 본다
      for (let i = 0; i < PANELS; i++) {
        for (const name of [ERRAND, GROUND, STOPS]) {
          const lab = page.getByRole("figure", { name });
          const pick = lab.locator(".cmp-pick").nth(i);
          if ((await pick.count()) === 0) continue;
          await pick.click();
          await expect(lab.locator(`.cmp-body [data-panel="${i}"]:visible`)).toHaveCount(1);
        }
        expect(await horizontalOverflow(page), `${i}번째 칸`).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page), `${i}번째 칸`).toEqual([]);
      }
    });
  }
});

test.describe("JS 를 끈 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("JS 없이도 첫 상태가 보이고 고를 수 있다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: ERRAND });
    await expect(lab.getByText(ERRANDS[0].why)).toBeVisible();
    await lab.getByText(ERRANDS[2].name, { exact: true }).click();
    await expect(lab.getByText(ERRANDS[2].why)).toBeVisible();
    await expect(lab.getByText(ERRANDS[0].why)).toBeHidden();
  });
});
