/**
 * 홈 — FIG.01 사진, 이 페이지 목차(§), CTA, 숫자 티커 최종값, 섹션 링크, 최신 카드 미리보기.
 */
import { buildGraph, type SourceDoc } from "../src/lib/graph/build-graph";
import { DISC, modelProjector, STAGE, TALLEST, VIEWS } from "../src/lib/graph/home-camera";
import { placeLabels } from "../src/lib/graph/home-labels";
import { buildHomeModel } from "../src/lib/graph/home-model";
import { assembly } from "../src/lib/graph/home-scene";
import { renderStaticModel } from "../src/lib/graph/home-svg";
import { blogs, cards, projects, showcase } from "./support/site";
import { expect, gotoReady, headerBottom, horizontalOverflow, presetTheme, seriousA11yViolations, test } from "./support/fixtures";
import type { Page } from "@playwright/test";

/** 홈 숫자 스트립 — page.tsx 의 ENGINE_MONTHS(5년 5개월)와 실제 콘텐츠 수 */
const STATS = [
  { label: "개발 기록", value: blogs.length },
  { label: "프로젝트", value: projects.length },
  { label: "AI 쇼케이스", value: showcase.length },
  { label: "엔진 개발", value: 65 },
];
const pad2 = (n: number) => String(n).padStart(2, "0");

test.describe("홈 (데스크톱)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("FIG.01 인물 사진이 실제로 로드되고 4:5 비율·대체 텍스트를 가진다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    const img = page.getByRole("img", { name: /고경석 — 검은 재킷/ });
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("fetchpriority", "high");
    const info = await img.evaluate((el: HTMLImageElement) => ({
      complete: el.complete,
      naturalWidth: el.naturalWidth,
      naturalHeight: el.naturalHeight,
      w: el.getBoundingClientRect().width,
      h: el.getBoundingClientRect().height,
      src: el.currentSrc,
    }));
    expect(info.complete).toBe(true);
    expect(info.naturalWidth).toBeGreaterThan(300);
    expect(info.naturalWidth / info.naturalHeight).toBeCloseTo(0.8, 1);
    expect(info.w / info.h).toBeCloseTo(0.8, 1);
    expect(info.w).toBeGreaterThan(300);
    expect(info.src).toContain("/_next/image");
    await expect(page.locator("figcaption").first()).toContainText("Fig. 01");
    diag.assertClean();
  });

  test("이 페이지 목차(§01~§05)가 각 섹션 제목으로 이동하고 제목이 헤더에 가리지 않는다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    const toc = page.getByRole("navigation", { name: "이 페이지 목차" });
    const links = toc.getByRole("link");
    await expect(links).toHaveCount(5);
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
    expect(hrefs).toEqual(["#works-title", "#method-title", "#insights-title", "#showcase-title", "#cardnews-title"]);
    for (const href of hrefs) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await toc.locator(`a[href="${href}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      const target = page.locator(href);
      await expect(target).toBeInViewport();
      await expect
        .poll(async () => (await target.boundingBox())!.y, { message: `${href} 제목이 고정 헤더 아래에 보여야 함` })
        .toBeGreaterThanOrEqual(await headerBottom(page));
    }
    diag.assertClean();
  });

  test("숫자 티커는 실제 콘텐츠 수(최종값)에서 멈춘다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    const strip = page.getByRole("region", { name: "주요 수치" });
    await strip.scrollIntoViewIfNeeded();
    for (const s of STATS) {
      const dd = strip.locator("div", { has: page.locator("dt", { hasText: s.label }) }).locator("dd");
      // 스크린리더용 최종값 + 애니메이션 숫자 둘 다 최종값이어야 한다
      await expect(dd.locator(".sr-only")).toHaveText(pad2(s.value));
      await expect(dd.locator('span[aria-hidden="true"]')).toHaveText(pad2(s.value), { timeout: 8000 });
    }
    diag.assertClean();
  });

  test("히어로 CTA·섹션 더보기·마무리 CTA 가 올바른 곳으로 이동한다", async ({ page, diag }) => {
    const cases: { name: RegExp; url: RegExp }[] = [
      { name: /^프로젝트 보기/, url: /\/projects$/ },
      { name: /^기록 읽기$/, url: /\/blog$/ },
      { name: /^카드뉴스 전체 보기/, url: /\/card-news$/ },
      { name: /^소식 받기/, url: /\/subscribe$/ },
      { name: /^프로젝트 상의하기$/, url: /\/about$/ },
      { name: new RegExp(`^전체 ${pad2(projects.length)}`), url: /\/projects$/ },
      { name: new RegExp(`^전체 ${String(blogs.length).padStart(3, "0")}`), url: /\/blog$/ },
      { name: new RegExp(`^전체 ${pad2(showcase.length)}`), url: /\/showcase$/ },
    ];
    for (const c of cases) {
      await gotoReady(page, "/");
      await page.locator("main").getByRole("link", { name: c.name }).first().click();
      await expect(page).toHaveURL(c.url);
    }
    diag.assertClean();
  });

  test("프로젝트·최신 기록·쇼케이스 목록이 실제 데이터 순서로 링크된다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    const works = page.locator("section", { has: page.locator("#works-title") });
    const workHrefs = await works.locator('a[href^="/projects/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(workHrefs).toEqual(projects.slice(0, 4).map((p) => `/projects/${p.slug}`));

    const insights = page.locator("section", { has: page.locator("#insights-title") });
    const postHrefs = await insights.locator('a[href^="/blog/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("href")))]);
    expect(postHrefs).toEqual(blogs.slice(0, 4).map((b) => `/blog/${b.slug}`));

    const sc = page.locator("section", { has: page.locator("#showcase-title") });
    const scHrefs = await sc.locator('a[href^="/showcase/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(scHrefs).toEqual(showcase.slice(0, 3).map((s) => `/showcase/${s.slug}`));

    await works.locator(`a[href="/projects/${projects[0].slug}"]`).click();
    await expect(page.locator("h1")).toHaveText(projects[0].title);
    diag.assertClean();
  });

  test("최신 카드 미리보기 3장이 최신 카드 상세로 연결된다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    const section = page.locator("section", { has: page.locator("#cardnews-title") });
    const links = section.locator('a[href^="/card-news/"]');
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(hrefs).toEqual(cards.slice(0, 3).map((c) => `/card-news/${c.id}`));
    await expect(links).toHaveCount(3);
    for (const l of await links.all()) await expect(l).toBeVisible();
    await links.first().click();
    await expect(page).toHaveURL(new RegExp(`/card-news/${cards[0].id}$`));
    await expect(page.locator("h1")).toBeVisible();
    diag.assertClean();
  });
});

test.describe("홈 (모바일·태블릿)", () => {
  test("모바일에서는 제목 → 사진 → 리드 순서로 보이고 페이지 목차는 숨는다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page, "/");
    await expect(page.getByRole("navigation", { name: "이 페이지 목차" })).toBeHidden();
    const h1 = await page.locator("#hero-title").boundingBox();
    const fig = await page.getByRole("img", { name: /고경석 — 검은 재킷/ }).boundingBox();
    const cta = await page.getByRole("link", { name: /^프로젝트 보기/ }).boundingBox();
    expect(h1!.y).toBeLessThan(fig!.y);
    expect(fig!.y).toBeLessThan(cta!.y);
    diag.assertClean();
  });

  test("태블릿 폭(sm~md)에서는 카드 미리보기 2장만 보인다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await gotoReady(page, "/");
    const links = page.locator("section", { has: page.locator("#cardnews-title") }).locator('a[href^="/card-news/"]');
    await expect(links.nth(0)).toBeVisible();
    await expect(links.nth(1)).toBeVisible();
    await expect(links.nth(2)).toBeHidden();
    diag.assertClean();
  });

  test("동작 줄이기(reduced-motion)에서도 숫자 티커가 0이 아닌 최종값을 보여 준다", async ({ page, diag }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/");
    const strip = page.getByRole("region", { name: "주요 수치" });
    for (const s of STATS) {
      const dd = strip.locator("div", { has: page.locator("dt", { hasText: s.label }) }).locator("dd");
      await expect(dd.locator('span[aria-hidden="true"]')).toHaveText(pad2(s.value));
    }
    diag.assertClean();
  });
});

/* ── Fig. 02 지식 모형 ─────────────────────────────────── */

const doc = (slug: string, terms: string[], kind: SourceDoc["kind"] = "post"): SourceDoc => ({
  kind, slug, title: `글 ${slug}`, summary: "", href: `/blog/${slug}`, terms,
});
const sampleDocs = [
  ...Array.from({ length: 6 }, (_, i) => doc(`a${i}`, i % 2 ? ["RAG", "MCP"] : ["RAG"])),
  doc("b", ["보안", "MCP"]), doc("c", ["로봇"], "project"),
];

test.describe("Fig. 02 모형 데이터", () => {
  const model = buildHomeModel(buildGraph(sampleDocs));

  test("기둥 높이는 기록 수에 비례하고 기록이 많은 주제가 앞에 온다", () => {
    expect(model.topics[0]).toMatchObject({ id: "topic:rag", docs: expect.any(Array) });
    for (const t of model.topics) expect(t.head[1]).toBeCloseTo(t.docs.length * model.step, 2);
    expect(model.topics[0].head[1]).toBeCloseTo(TALLEST, 2);
  });

  test("카드뉴스는 싣지 않고, 배치는 매번 같으며 원판 안에 들어온다", () => {
    const withCard = buildHomeModel(buildGraph([...sampleDocs, doc("9", ["RAG"], "card")]));
    expect(withCard.docs.map((d) => d.href)).toEqual(model.docs.map((d) => d.href));
    expect(buildHomeModel(buildGraph(sampleDocs))).toEqual(model);
    for (const [x, , z] of model.topics.map((t) => t.head)) expect(Math.hypot(x, z)).toBeLessThan(DISC);
  });

  test("세 방향 모두 원판과 가장 높은 기둥이 무대 안에 들어온다", () => {
    for (const cam of Object.values(VIEWS)) {
      const project = modelProjector(cam, STAGE.width, STAGE.height);
      const edge = Array.from({ length: 36 }, (_, i) => project([Math.cos(i / 5.73) * DISC, 0, Math.sin(i / 5.73) * DISC]));
      for (const p of [...edge, project([0, TALLEST, 0])]) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(STAGE.width);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(STAGE.height);
      }
    }
  });

  test("이름표는 겹치지 않게 놓고, 고른 주제의 이름표는 언제나 보인다", () => {
    const at = (x: number) => ({ x, y: 100, s: 1, depth: 0 });
    const size = { w: 80, h: 24 };
    // 앞의 둘은 거의 같은 자리라 하나만 남고, 멀리 있는 것은 그대로 보인다
    const slots = placeLabels([at(200), at(202), at(500)], [size, size, size], [9, 1, 3], 600, 1);
    expect(slots).toEqual([-1, 0, 0]);
  });

  test("조립은 흩어진 상태에서 시작해 완성으로 끝난다", () => {
    expect(assembly(model, 0).land.every((v) => v === 0)).toBe(true);
    expect(assembly(model, 20_000).done).toBe(true);
    expect(renderStaticModel(model).svg).not.toContain("NaN");
  });
});

/** 도판까지 내려가 조립이 끝나고 엔진이 붙을 때까지 기다린다 */
async function openMap(page: Page) {
  await gotoReady(page, "/");
  await page.locator(".kmap-stage").scrollIntoViewIfNeeded();
  await expect(page.locator(".kmap-stage[data-live]")).toBeAttached();
  await expect(page.locator('.kmap-label[aria-checked="true"]:not([data-off])')).toBeVisible();
}
const readout = (page: Page) => page.locator(".kmap-readout").textContent();
const isMoving = async (page: Page) => {
  const before = await page.locator(".kmap-canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.waitForTimeout(500);
  return before !== (await page.locator(".kmap-canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL()));
};

test.describe("Fig. 02 지식 모형", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("키보드로 주제를 옮기면 표제란이 따라 바뀌고, 그 주제의 그래프로 갈 수 있다", async ({ page, diag }) => {
    await openMap(page);
    const group = page.getByRole("radiogroup", { name: "주제 고르기" });
    const first = group.getByRole("radio", { checked: true });
    const firstName = await first.textContent();
    await first.focus();
    await page.keyboard.press("ArrowRight");
    const second = group.getByRole("radio", { checked: true });
    await expect(second).toBeFocused();
    await expect(second).toBeVisible();
    expect(await second.textContent()).not.toBe(firstName);
    const panel = page.getByRole("region", { name: "고른 주제" });
    const title = (await panel.getByRole("heading", { level: 3 }).textContent())!;
    expect(await second.textContent()).toContain(title);
    await page.keyboard.press("End");
    await expect(panel).toContainText(/주제 (\d+) \/ \1/);
    await page.keyboard.press("Home");
    await expect(first).toHaveText(firstName!);
    await panel.getByRole("link", { name: /그래프에서 보기/ }).click();
    await expect(page).toHaveURL(/\/graph\?node=topic%3A/);
    diag.assertClean();
  });

  test("끌면 돌고, 손댄 뒤에는 스스로 돌지 않으며, 버튼으로 다시 돌린다", async ({ page, diag }) => {
    await openMap(page);
    const box = (await page.locator(".kmap-stage").boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height - 60];
    const before = await readout(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 160, y, { steps: 8 });
    await page.mouse.up();
    expect(await readout(page)).not.toBe(before);
    const spin = page.getByRole("button", { name: "다시 돌리기" });
    await expect(spin).toBeVisible();
    await expect.poll(() => isMoving(page), { message: "관성이 잦아들면 멈춰야 함" }).toBe(false);
    await page.mouse.move(box.x + box.width + 40, 5);
    await spin.click();
    await expect.poll(() => isMoving(page)).toBe(true);
    diag.assertClean();
  });

  test("점에 올리면 제목이 뜨고 누르면 그 글로 간다", async ({ page, diag }) => {
    await openMap(page);
    await page.getByRole("button", { name: "평면" }).click();
    await expect.poll(() => isMoving(page)).toBe(false);
    const box = (await page.locator(".kmap-stage").boundingBox())!;
    const tag = page.locator(".kmap-tag[data-on]");
    let href: string | null = null;
    for (let y = 60; y < box.height - 40 && !href; y += 10) {
      for (let x = 40; x < box.width - 40 && !href; x += 10) {
        await page.mouse.move(box.x + x, box.y + y);
        if ((await tag.count()) === 0) continue;
        href = await tag.getAttribute("href");
        await page.mouse.click(box.x + x, box.y + y);
      }
    }
    expect(href).toBeTruthy();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    diag.assertClean();
  });

  test("정지 도판에서 캔버스로 바뀌고 조립되는 동안 레이아웃이 움직이지 않는다", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { shift: number };
      w.shift = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { value: number })[]) w.shift += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await openMap(page);
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.001);
  });

  test("화면 밖으로 나가면 그리기를 멈춘다", async ({ page }) => {
    await openMap(page);
    await expect.poll(() => isMoving(page)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    expect(await isMoving(page)).toBe(false);
  });

  test("움직임 줄이기에서는 조립도 회전도 없이 완성된 모형이 멈춰 있다", async ({ page, diag }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openMap(page);
    expect(await isMoving(page)).toBe(false);
    expect(await page.locator(".kmap-label:not([data-off])").count()).toBeGreaterThan(10);
    diag.assertClean();
  });

  test("펼친 목록에 모든 공개 글과 프로젝트가 링크로 있다", async ({ page }) => {
    await gotoReady(page, "/");
    await page.getByText("주제별 목록으로 보기").click();
    const hrefs = await page.locator(".kmap-index a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(hrefs).toEqual(expect.arrayContaining([...blogs.map((b) => `/blog/${b.slug}`), ...projects.map((p) => `/projects/${p.slug}`)]));
    expect(hrefs.some((h) => h?.startsWith("/card-news"))).toBe(false);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`심각한 접근성 위반이 없다 (${theme})`, async ({ page }) => {
      await presetTheme(page, theme);
      await openMap(page);
      expect((await seriousA11yViolations(page)).filter((v) => v.includes("kmap"))).toEqual([]);
    });
  }
});

test.describe("Fig. 02 (자바스크립트 없음·모바일)", () => {
  test("자바스크립트가 없어도 도판, 이름표, 목록이 보인다", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator(".kmap-svg")).toBeVisible();
    await expect(page.locator('.kmap-label[aria-checked="true"]')).toBeVisible();
    await expect(page.getByRole("region", { name: "고른 주제" }).getByRole("link").first()).toBeVisible();
    await page.getByText("주제별 목록으로 보기").click();
    await expect(page.locator(".kmap-index a").first()).toBeVisible();
    await context.close();
  });

  test("320px 에서 가로로 넘치지 않고, 세로 끌기는 페이지 스크롤에 맡긴다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openMap(page);
    const { overflow, culprits } = await horizontalOverflow(page);
    expect(overflow, culprits.join("\n")).toBe(0);
    await expect(page.locator(".kmap-stage")).toHaveCSS("touch-action", "pan-y");
    diag.assertClean();
  });
});
