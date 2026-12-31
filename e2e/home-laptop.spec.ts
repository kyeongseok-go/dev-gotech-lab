/**
 * 홈 첫 장면 — 스크롤하면 노트북이 다섯 층으로 벌어진다.
 * 자료와 시간표는 계산으로, 화면은 3D 를 못 쓰는 창(정지 그림)에서 본다.
 * 3D 가 되는 창은 home-laptop-3d.spec.ts 에 있다.
 */
import fs from "node:fs";
import path from "node:path";
import { FIELDS } from "../src/lib/ai-map/fields";
import { loadMap } from "../src/lib/ai-map/load";
import { CAST, castViews } from "../src/lib/cast";
import { toCardView, type CardNewsItem } from "../src/lib/card-news";
import { JOB_FIELDS, laptopCards, laptopJobs, laptopMaker, laptopQuiz, laptopRecords, monthsLabel, PICKS_PER_JOB, RECORDS } from "../src/lib/home-laptop";
import { BEATS, copyAt, LAYER_COUNT, layerAt, layerStop, LAYERS_END, paintAt, panelAt, poseAt } from "../src/lib/laptop-timeline";
import { blogs, cards, projects } from "./support/site";
import { brokenImages, expect, gotoReady, horizontalOverflow, presetTheme, scrollThrough, seriousA11yViolations, test } from "./support/fixtures";

const steps = Array.from({ length: 1001 }, (_, i) => i / 1000);
const TRACK = ".lap";

test.describe("첫 장면 시간표", () => {
  test("홈페이지 화면과 카드뉴스는 덮개가 닫힌 사이에만 바뀐다", () => {
    let before = poseAt(0).showsHome;
    expect(before).toBe(true);
    let swaps = 0;
    for (const t of steps) {
      const { showsHome, lid } = poseAt(t);
      if (showsHome !== before) { swaps++; expect(lid, `t=${t}`).toBeLessThan(0.02); }
      before = showsHome;
    }
    expect(swaps).toBe(2);
  });

  test("돌아선 뒤 닫히기 전까지 홈페이지를 볼 시간이 있다", () => {
    const held = steps.filter((t) => { const p = poseAt(t); return p.showsHome && p.turn > 0.98 && p.lid > 0.98 && t < 0.5; });
    expect(held.length / steps.length).toBeGreaterThan(0.06);
  });

  test("층 설명은 한 번에 하나만 읽히고, 층마다 다 보이는 자리가 있다", () => {
    for (const t of steps) expect(Array.from({ length: LAYER_COUNT }, (_, i) => panelAt(t, i)).filter((p) => p.opacity > 0.3).length).toBeLessThanOrEqual(1);
    for (let i = 0; i < LAYER_COUNT; i++) {
      expect(panelAt(layerStop(i), i).opacity).toBe(1);
      expect(layerAt(layerStop(i))).toBe(i);
      expect(poseAt(layerStop(i)).focus).toBeCloseTo(i, 1);
    }
  });

  test("제목은 처음에, 마무리는 끝에 다 보이고 바탕은 사이트 바탕으로 시작해 끝난다", () => {
    expect(copyAt(0, "hero").opacity).toBe(1);
    expect(copyAt(1, "end").opacity).toBe(1);
    expect(paintAt(0)).toEqual({ paint: ["--do-page", "--lap-hot", 0], ink: "--do-on-surface", paper: "--do-page" });
    expect(paintAt(1).paint.slice(1)).toEqual(["--do-page", 1]);
    expect(BEATS.explode.from).toBeGreaterThanOrEqual(BEATS.close.to);
    expect(LAYERS_END).toBeLessThan(0.9);
  });
});

test.describe("첫 장면 자료", () => {
  const jobs = laptopJobs(loadMap());

  test("자판의 도구 수와 고르는 법은 도구 지도에서 센 값이다", () => {
    expect(jobs).toHaveLength(8);
    expect(JOB_FIELDS).toHaveLength(8);
    for (const job of jobs) {
      const field = loadMap().fields.find((f) => job.href.endsWith(`/${f.id}`))!;
      expect(job.count).toBe(field.tools.length);
      expect(job.picks.map((p) => p.situation)).toEqual(field.picks.slice(0, PICKS_PER_JOB).map((p) => p.situation));
    }
  });

  test("카드는 최신 셋이고 이유가 없으면 요점으로 채운다", () => {
    const views = cards.slice(0, 3).map((c) => toCardView(c as CardNewsItem));
    const made = laptopCards(views, (url) => `줄인 ${url}`);
    expect(made.map((c) => c.id)).toEqual(cards.slice(0, 3).map((c) => c.id));
    expect(made.every((c) => c.title && c.why && /^\d+월 \d+일$/.test(c.day))).toBe(true);
    expect(laptopCards([{ ...views[0], why: undefined, points: ["첫 요점"] }], String)[0].why).toBe("첫 요점");
  });

  test("퀴즈의 숫자는 실험 자료와 같고 정답이 보기에 있다", () => {
    const quiz = laptopQuiz();
    expect(quiz.helped + quiz.same + quiz.harmed).toBe(quiz.total);
    expect(quiz.choices).toContain(quiz.helped);
    expect(new Set(quiz.choices).size).toBe(3);
  });

  test("배터리의 숫자는 이어지는 글 본문에 있다", () => {
    for (const { slug, big } of RECORDS) {
      const source = fs.readFileSync(path.resolve(__dirname, `../content/blog/${slug}.mdx`), "utf8");
      expect(source, `${slug} 에 ${big} 이 없다`).toContain(big);
    }
    expect(laptopRecords(blogs).map((r) => r.title)).toEqual(RECORDS.map((r) => blogs.find((b) => b.slug === r.slug)!.title));
    expect(() => laptopRecords([])).toThrow(/없습니다/);
  });

  test("경력은 달 수에서, 서비스 이름은 프로젝트 자료에서 만든다", () => {
    expect([monthsLabel(65), monthsLabel(24), monthsLabel(7)]).toEqual(["5년 5개월", "2년", "7개월"]);
    const { works } = laptopMaker(projects, 65);
    expect(works.find((w) => w.label === "서비스")!.text).toContain("ParkMate");
    expect(laptopMaker([], 65).works.map((w) => w.label)).toEqual(["엔진"]);
  });
});

test.describe("첫 장면 (정지 그림)", () => {
  test("움직임 줄이기에서는 완성 장면과 다섯 층을 차례로 읽는다", async ({ page, diag }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await gotoReady(page, "/");
    await scrollThrough(page);
    await expect(page.locator(".lap-still").first()).toBeVisible();
    const tops: number[] = [];
    for (let i = 0; i < LAYER_COUNT; i++) {
      const panel = page.locator(`#lap-${i}`);
      await expect(panel).toBeVisible();
      tops.push((await panel.boundingBox())!.y);
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    await expect(page.locator(".lap-canvas")).toBeHidden();
    expect(await brokenImages(page)).toEqual([]);
    diag.assertClean();
  });

  test("자바스크립트가 없어도 글과 링크, 캐릭터 이야기가 모두 보인다", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("#hero-title")).toBeVisible();
    for (let i = 0; i < LAYER_COUNT; i++) await expect(page.locator(`#lap-${i}`).getByRole("link").last()).toBeVisible();
    await page.locator('.cast-pick[value="bug"]').focus();
    await page.keyboard.press("Space");
    await expect(page.locator('.cast-note[data-id="bug"]')).toBeVisible();
    await context.close();
  });

  test("그래픽 장치가 없는 창에서는 3D 를 받지 않고 바로 정지 그림으로 읽는다", async ({ page }) => {
    await gotoReady(page, "/");
    const device = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "없음";
    });
    test.skip(!/swiftshader|llvmpipe|없음/i.test(device), `그래픽 장치가 있다: ${device}`);
    await expect(page.locator(`${TRACK}[data-still]`)).toBeAttached();
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);
    await expect(page.locator(`${TRACK}[data-live]`)).toHaveCount(0);
  });

  for (const width of [320, 390, 768]) {
    test(`${width}px 에서 가로로 넘치지 않고 첫 화면의 글과 노트북이 겹치지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 700 ? 844 : 1024 });
      await gotoReady(page, "/");
      const { overflow, culprits } = await horizontalOverflow(page);
      expect(overflow, culprits.join("\n")).toBe(0);
      const poster = (await page.locator(".lap-poster img").boundingBox())!;
      const title = (await page.locator("#hero-title").boundingBox())!;
      // 그림 아래쪽 1/8 은 옅어지는 그림자다
      expect(title.y).toBeGreaterThan(poster.y + poster.height * 0.82);
      await expect(page.getByRole("link", { name: /^프로젝트 보기/ })).toBeInViewport({ ratio: 1 });
    });
  }
});

test.describe("고텍이와 친구들", () => {
  test("모두 실제 글이나 도구 지도로 이어지고, 없는 글이면 빌드를 멈춘다", () => {
    const views = castViews(blogs);
    expect(views.map((v) => v.id)).toEqual(CAST.map((c) => c.id));
    for (const { link } of views) {
      const [, kind, id] = link.href.split("/");
      if (kind === "blog") expect(blogs.map((b) => b.slug)).toContain(id);
      if (kind === "ai-map") expect(FIELDS.map((f) => f.id)).toContain(id);
    }
    expect(() => castViews([])).toThrow(/없습니다/);
  });

  test("누르거나 방향키로 옮기면 맡은 이야기와 글 링크가 바뀐다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/");
    const cast = page.locator("section", { has: page.locator("#cast-title") });
    await cast.scrollIntoViewIfNeeded();
    await expect(cast.getByRole("radio", { checked: true })).toHaveValue("gotechy");
    await cast.locator('label[for="cast-token"]').click();
    await expect(cast.locator('.cast-note[data-id="token"]')).toBeVisible();
    await expect(cast.locator(".cast-note:visible")).toHaveCount(1);
    const first = await cast.getByRole("radio", { checked: true }).inputValue();
    await cast.getByRole("radio", { checked: true }).focus();
    await page.keyboard.press("ArrowRight");
    expect(await cast.getByRole("radio", { checked: true }).inputValue()).not.toBe(first);
    const link = cast.locator(".cast-note:visible a");
    const href = (await link.getAttribute("href"))!;
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    diag.assertClean();
  });

  for (const width of [320, 390, 1041, 1440]) {
    test(`${width}px 에서 캐릭터를 모두 누를 수 있고 이름표가 서로 겹치지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoReady(page, "/");
      await page.locator("#cast-title").scrollIntoViewIfNeeded();
      for (const { id } of CAST) {
        await page.locator(`label[for="cast-${id}"] .cast-name`).click();
        await expect(page.locator(`#cast-${id}`)).toBeChecked();
      }
      // 누르는 동안 화면이 스크롤되므로 자리는 다 누른 뒤 한 번에 잰다
      const boxes = await page.locator(".cast-name").evaluateAll((names) => names.map((el) => {
        const { x, y, width: w, height } = el.getBoundingClientRect();
        return { x, y, width: w, height };
      }));
      expect(boxes).toHaveLength(CAST.length);
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        const isApart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(isApart, "이름표가 겹친다").toBe(true);
      }));
    });
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`정지 장면과 캐릭터 절에 심각한 접근성 위반이 없다 (${theme})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await presetTheme(page, theme);
    await gotoReady(page, "/");
    await scrollThrough(page);
    expect(await seriousA11yViolations(page)).toEqual([]);
  });
}
