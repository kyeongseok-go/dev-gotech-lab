/**
 * 홈 — 첫 화면 노트북 그림, 이 페이지 목차(§), CTA, 숫자 티커 최종값, 섹션 링크, 최신 카드 미리보기.
 */
import AxeBuilder from "@axe-core/playwright";
import { FIELDS } from "../src/lib/ai-map/fields";
import { loadMap } from "../src/lib/ai-map/load";
import { homeModel } from "../src/lib/ai-map/model";
import { DISC, modelProjector, STAGE, TALLEST, VIEWS } from "../src/lib/graph/home-camera";
import { guessLabelSize, placeLabels } from "../src/lib/graph/home-labels";
import { buildMapModel, type MapModel, type PillarInput, type PointInput } from "../src/lib/graph/home-model";
import { assembly } from "../src/lib/graph/home-scene";
import { renderStaticModel } from "../src/lib/graph/home-svg";
import { showcaseHref } from "../src/lib/case-studies";
import { blogs, cards, projects, showcaseAll } from "./support/site";
import { expect, gotoReady, headerBottom, horizontalOverflow, presetTheme, test } from "./support/fixtures";
import type { Page } from "@playwright/test";

/** 홈 숫자 스트립 — page.tsx 의 ENGINE_MONTHS(5년 5개월)와 실제 콘텐츠 수 */
const STATS = [
  { label: "개발 기록", value: blogs.length },
  { label: "프로젝트", value: projects.length },
  { label: "AI 쇼케이스", value: showcaseAll.length },
  { label: "엔진 개발", value: 65 },
];
const pad2 = (n: number) => String(n).padStart(2, "0");

test.describe("홈 (데스크톱)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("첫 화면 그림은 노트북이고, 얼굴 사진은 따로 걸지 않는다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    const img = page.getByRole("img", { name: /G 무늬를 새긴 노트북/ });
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("fetchpriority", "high");
    const info = await img.evaluate((el: HTMLImageElement) => ({
      complete: el.complete,
      natural: el.naturalWidth / el.naturalHeight,
      shown: el.getBoundingClientRect().width / el.getBoundingClientRect().height,
      w: el.getBoundingClientRect().width,
    }));
    expect(info.complete).toBe(true);
    expect(info.natural).toBeCloseTo(1.3, 2);
    expect(info.shown).toBeCloseTo(1.3, 1);
    expect(info.w).toBeGreaterThan(600);
    // 얼굴은 노트북 화면에 뜨는 홈페이지 그림 안에만 있다. 이름과 하는 일은 바로 아래 글로 남긴다
    await expect(page.locator('img[src*="portrait"], img[srcset*="portrait"]')).toHaveCount(0);
    await expect(page.locator("#after-laptop")).toContainText("고경석, 풀스택 엔지니어");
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
      { name: new RegExp(`^전체 ${pad2(showcaseAll.length)}`), url: /\/showcase$/ },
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
    const scHrefs = await sc.locator("li > a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(scHrefs).toEqual(showcaseAll.slice(0, 3).map((s) => showcaseHref(s.slug)));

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
    // 제목은 그림 속 글자가 아니라 읽을 수 있는 글로 나온다
    for (let i = 0; i < 3; i++) await expect(links.nth(i).getByRole("heading")).toHaveText(cards[i].title);
    await links.first().click();
    await expect(page).toHaveURL(new RegExp(`/card-news/${cards[0].id}$`));
    await expect(page.locator("h1")).toBeVisible();
    diag.assertClean();
  });
});

test.describe("홈 (모바일·태블릿)", () => {
  test("모바일에서는 노트북 → 제목 → 단추 순서로 보이고 페이지 목차는 숨는다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page, "/");
    await expect(page.getByRole("navigation", { name: "이 페이지 목차" })).toBeHidden();
    const h1 = await page.locator("#hero-title").boundingBox();
    const fig = await page.getByRole("img", { name: /G 무늬를 새긴 노트북/ }).boundingBox();
    const cta = await page.getByRole("link", { name: /^프로젝트 보기/ }).boundingBox();
    expect(fig!.y).toBeLessThan(h1!.y);
    expect(h1!.y).toBeLessThan(cta!.y);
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

/** 화면과 같은 재료로 만든 모형 */
const siteModel = () => homeModel(loadMap());

const pillar = (id: string, value: number): PillarInput => ({ id, name: `기둥 ${id}`, value, blurb: "" });
const point = (id: string, mark: number, ...pillars: string[]): PointInput => ({ id, title: `점 ${id}`, note: "", mark, pillars, href: `/x/${id}` });

/** 기둥 count 개에 점 total 개를 고르지 않게 건 합성 데이터. 점마다 기둥 1~3개에 걸린다 */
function crowd(count: number, total: number): MapModel {
  const points = Array.from({ length: total }, (_, i) => {
    const main = Math.floor(count * ((i * 0.618) % 1) ** 1.6);
    const extra = [(main + 1 + (i % 5)) % count, (main + 3 + (i % 7)) % count].slice(0, i % 3);
    return point(String(i), i % 4, ...[main, ...extra].map(String));
  });
  const valueOf = (id: string) => points.filter((p) => p.pillars[0] === id).length;
  return buildMapModel(Array.from({ length: count }, (_, i) => pillar(String(i), valueOf(String(i)))), points);
}

test.describe("Fig. 02 모형 데이터", () => {
  const pillars = [pillar("low", 10), pillar("high", 40), pillar("mid", 25)];
  const points = [point("a", 1, "low", "high"), point("b", 0, "mid"), point("c", 1, "high"), point("고아", 0, "없는 기둥")];
  const model = buildMapModel(pillars, points);

  test("기둥은 값이 큰 순서로 서고 높이는 값에 비례한다", () => {
    expect(model.pillars.map((p) => p.id)).toEqual(["high", "mid", "low"]);
    for (const p of model.pillars) expect(p.head[1]).toBeCloseTo((TALLEST * p.value) / 40, 2);
    expect(model.tick.height / model.tick.value).toBeCloseTo(TALLEST / 40, 2);
  });

  test("점은 첫 번째 기둥에 매달리고, 걸 기둥이 없는 점은 빠진다", () => {
    expect(model.points.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(model.points[0].pillars).toEqual([2, 0]);
    // 매달린 점이 먼저, 실로만 이어진 점이 뒤
    expect(model.pillars[0].points).toEqual([2, 0]);
    for (const p of crowd(14, 150).points) {
      const [x, y, z] = crowd(14, 150).pillars[p.pillars[0]].head;
      expect(Math.hypot(p.pos[0] - x, p.pos[2] - z)).toBeLessThan(0.2);
      expect(p.pos[1]).toBeLessThan(y);
    }
  });

  test("배치는 매번 같고, 입력을 바꾸지 않으며, 기둥이 원판 안에 선다", () => {
    const frozen = [pillars, points].map((list) => JSON.stringify(list));
    expect(buildMapModel(pillars, points)).toEqual(model);
    expect([pillars, points].map((list) => JSON.stringify(list))).toEqual(frozen);
    for (const { head: [x, , z] } of crowd(14, 150).pillars) expect(Math.hypot(x, z)).toBeLessThan(DISC);
  });

  test("비어 있거나 하나뿐이어도 좌표가 깨지지 않는다", () => {
    expect(buildMapModel([], [])).toMatchObject({ pillars: [], points: [] });
    const single = buildMapModel([pillar("one", 1)], [point("a", 0, "one")]);
    expect(renderStaticModel(single).svg).not.toContain("NaN");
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

  for (const [count, total] of [[3, 6], [FIELDS.length, 150], [FIELDS.length, 400]]) {
    test(`기둥 ${count}개·점 ${total}개여도 어느 각도에서나 무대 밖으로 잘리지 않는다`, () => {
      const { points: beads, pillars: posts } = crowd(count, total);
      const spots = [...beads.map((d) => d.pos), ...posts.map((t) => t.head)];
      for (let yaw = 0; yaw < 6.2; yaw += 0.6) {
        for (const pitch of [0, 0.3, 0.46, 0.8, 1.2, Math.PI / 2]) {
          const at = spots.map(modelProjector({ yaw, pitch, lens: VIEWS.model.lens }, STAGE.width, STAGE.height));
          const [xs, ys] = [at.map((p) => p.x), at.map((p) => p.y)];
          expect(Math.min(...ys), `회전 ${yaw} 기울기 ${pitch}`).toBeGreaterThan(20);
          expect(Math.max(...ys)).toBeLessThan(STAGE.height);
          expect(Math.min(...xs)).toBeGreaterThan(0);
          expect(Math.max(...xs)).toBeLessThan(STAGE.width);
        }
      }
    });
  }

  test("이름표는 겹치지 않게 놓고, 고른 기둥의 이름표는 언제나 보인다", () => {
    const at = (x: number) => ({ x, y: 100, s: 1, depth: 0 });
    const size = { w: 80, h: 24 };
    // 앞의 둘은 거의 같은 자리라 하나는 위로 올려 줄로 잇는다
    expect(placeLabels([at(200), at(202), at(500)], [size, size, size], [9, 1, 3], 600, 1)).toEqual([6, 0, 0]);
    // 좁은 화면에서는 줄을 세우지 않고 하나만 남긴다
    expect(placeLabels([at(200), at(202), at(400)], [size, size, size], [9, 1, 3], 460, 1)).toEqual([-1, 0, 0]);
    // 다른 기둥에 올려 봐도 고른 기둥의 이름표가 먼저다
    expect(placeLabels([at(200), at(202)], [size, size], [9, 1], 460, 1, [-1, 0], 0)).toEqual([-1, 0]);
  });

  test("모든 분야의 이름표는 데스크톱 폭에서 어느 각도로 돌려도 보인다", () => {
    const { pillars: posts } = crowd(FIELDS.length, 150);
    const sizes = FIELDS.map((f) => guessLabelSize(f.name));
    const width = 640;
    for (let yaw = 0; yaw < 6.2; yaw += 0.1) {
      const heads = posts.map((p) => p.head).map(modelProjector({ ...VIEWS.model, yaw }, width, width * 0.84));
      const slots = placeLabels(heads, sizes, posts.map(() => 1), width, 0);
      expect(slots.map((s, i) => (s < 0 ? FIELDS[i].name : "")).filter(Boolean), `회전 ${yaw.toFixed(1)}`).toEqual([]);
    }
  });

  test("조립은 흩어진 상태에서 시작해 완성으로 끝난다", () => {
    expect(assembly(model, 0).land.every((v) => v === 0)).toBe(true);
    expect(assembly(model, 20_000).done).toBe(true);
    expect(renderStaticModel(model).svg).not.toContain("NaN");
  });
});

const SECTION = 'section[aria-labelledby="map-title"]';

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

  test("키보드로 분야를 옮기면 표제란이 따라 바뀌고, 그 분야의 고르는 법으로 갈 수 있다", async ({ page, diag }) => {
    await openMap(page);
    const group = page.getByRole("radiogroup", { name: "분야 고르기" });
    const first = group.getByRole("radio", { checked: true });
    const firstName = await first.textContent();
    await first.focus();
    await page.keyboard.press("ArrowRight");
    const second = group.getByRole("radio", { checked: true });
    await expect(second).toBeFocused();
    await expect(second).toBeVisible();
    expect(await second.textContent()).not.toBe(firstName);
    const panel = page.getByRole("region", { name: "고른 분야" });
    const title = (await panel.getByRole("heading", { level: 3 }).textContent())!;
    expect(await second.textContent()).toContain(title);
    // 브라우저 단축키(Alt·Ctrl·Meta + 방향키)는 가로채지 않는다
    const wasTaken = await second.evaluate((el) => ["altKey", "ctrlKey", "metaKey"].map((key) => {
      const e = new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true, [key]: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    }));
    expect(wasTaken).toEqual([false, false, false]);
    await expect(second).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("End");
    await expect(panel).toContainText(/분야 (\d+) \/ \1/);
    await page.keyboard.press("Home");
    await expect(first).toHaveText(firstName!);
    await panel.getByRole("link", { name: /고르는 법 보기/ }).click();
    await expect(page).toHaveURL(/\/ai-map\?field=[a-z]+$/);
    diag.assertClean();
  });

  test("끌면 돌고, 손댄 뒤에는 스스로 돌지 않으며, 버튼으로 다시 돌린다", async ({ page, diag }) => {
    await openMap(page);
    const box = (await page.locator(".kmap-stage").boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height - 60];
    // 먼저 멈춰야 각도가 바뀐 것이 끌기 때문인지 알 수 있다
    await page.getByRole("button", { name: "회전 멈춤" }).click();
    await expect.poll(() => isMoving(page)).toBe(false);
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

  test("점에 올리면 제목이 뜨고 누르면 그 도구 설명으로 간다", async ({ page, diag }) => {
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

  test("가장자리에서 누르고 밖에서 놓아도 계속 끌리지 않고, Ctrl+클릭도 끌기가 되지 않는다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openMap(page);
    const box = (await page.locator(".kmap-stage").boundingBox())!;
    const inside = { x: box.x + 200, y: box.y + box.height - 25 };
    const before = await readout(page);
    // 문턱(6px)을 넘기 전에 밖으로 나가 놓는다
    await page.mouse.move(box.x + 3, inside.y);
    await page.mouse.down();
    await page.mouse.move(box.x - 12, inside.y);
    await page.mouse.up();
    await page.mouse.move(inside.x, inside.y, { steps: 6 });
    expect(await readout(page)).toBe(before);

    // macOS 의 Ctrl+클릭: 누름만 오고 놓음이 오지 않는 경우
    await page.locator(".kmap-stage").evaluate((el, at) => {
      const r = el.getBoundingClientRect();
      const send = (type: string, x: number, init: PointerEventInit) =>
        el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "mouse", clientX: r.left + x, clientY: r.top + at, ...init }));
      send("pointerdown", 200, { button: 0, buttons: 1, ctrlKey: true });
      send("pointermove", 320, { buttons: 1, ctrlKey: true });
    }, box.height - 25);
    expect(await readout(page)).toBe(before);
  });

  test("끌기를 마친 뒤 첫 키보드 누름이 먹히지 않는다", async ({ page }) => {
    await openMap(page);
    const box = (await page.locator(".kmap-stage").boundingBox())!;
    await page.mouse.move(box.x + 200, box.y + box.height - 25);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + box.height - 25, { steps: 5 });
    await page.mouse.move(box.x - 30, box.y + box.height - 25, { steps: 5 });
    await page.mouse.up();
    const other = page.locator('.kmap-label[aria-checked="false"]:not([data-off])').first();
    const name = (await other.textContent())!;
    await other.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("radiogroup", { name: "분야 고르기" }).getByRole("radio", { checked: true })).toHaveText(name);
  });

  test("다른 페이지에 갔다가 돌아와도 다시 그려지고 오류가 없다", async ({ page, diag }) => {
    await openMap(page);
    await page.getByRole("region", { name: "고른 분야" }).getByRole("link").first().click();
    await expect(page).toHaveURL(/\/ai-map\/[a-z]+#/);
    await page.goBack();
    await page.locator(".kmap-stage").scrollIntoViewIfNeeded();
    await expect(page.locator(".kmap-stage[data-live]")).toBeAttached();
    await page.getByRole("button", { name: "정면" }).click();
    await expect.poll(() => readout(page)).toContain("기울기 00°");
    diag.assertClean();
  });

  test("보임 소식이 '밖'과 '안'으로 묶여 와도 모형이 켜지고 돈다", async ({ page }) => {
    // 브라우저가 바쁘면 감시기의 소식이 한 번에 묶여 온다. 늘 그렇게 오게 만들어 마지막 소식을 따르는지 본다
    await page.addInitScript(() => {
      const Native = window.IntersectionObserver;
      window.IntersectionObserver = class extends Native {
        constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
          super((entries, observer) => {
            const outside = { target: entries[0].target, isIntersecting: false, intersectionRatio: 0 } as IntersectionObserverEntry;
            callback([outside, ...entries], observer);
          }, options);
        }
      };
    });
    await openMap(page);
    await expect.poll(() => isMoving(page), "모형이 스스로 돈다").toBe(true);
  });

  test("엔진을 받지 못하면 멈춘 그림으로 알리고, 숨어 있던 분야도 고르면 이름표가 보인다", async ({ page }) => {
    // 엔진 묶음만 골라 막는다
    await page.route("**/_next/static/chunks/**", async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      return body.includes("grabbed") ? route.abort() : route.fulfill({ response, body });
    });
    await gotoReady(page, "/");
    await page.locator(".kmap-stage").scrollIntoViewIfNeeded();
    await expect(page.locator(".kmap-hint")).toContainText("불러오지 못해");
    await expect(page.getByRole("button", { name: "평면" })).toBeDisabled();
    const group = page.getByRole("radiogroup", { name: "분야 고르기" });
    await group.getByRole("radio", { checked: true }).focus();
    // 모든 주제를 한 바퀴 돌며 초점과 이름표가 함께 보이는지 본다
    for (let i = 0; i < siteModel().pillars.length; i++) {
      await page.keyboard.press("ArrowRight");
      const chosen = group.getByRole("radio", { checked: true });
      await expect(chosen).toBeFocused();
      await expect(chosen).toHaveCSS("opacity", "1");
      await expect(chosen).toBeInViewport({ ratio: 0.9 });
    }
  });

  test("강제 색상 모드에서도 고른 분야와 이름표 테두리, 범례가 구분된다", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    await openMap(page);
    const style = (selector: string) => page.locator(selector).first().evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, border: s.borderTopWidth };
    });
    const chosen = await style('.kmap-label[aria-checked="true"]');
    const other = await style('.kmap-label[aria-checked="false"]:not([data-off])');
    expect(chosen.bg).not.toBe(other.bg);
    expect(other.border).toBe("1px");
    expect((await style('.kmap-mark[data-mark="pillar"]')).border).toBe("2px");
    expect((await style('.kmap-tool[aria-pressed="true"]')).bg).not.toBe((await style('.kmap-tool[aria-pressed="false"]')).bg);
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
    expect(await page.locator(".kmap-label:not([data-off])").count()).toBeGreaterThan(3);
    await expect(page.locator(".kmap-spin")).toBeHidden();
    diag.assertClean();
  });

  test("펼친 목록에 모형의 모든 점이 링크로 있다", async ({ page }) => {
    await gotoReady(page, "/");
    await page.getByText("분야별 목록으로 보기").click();
    const hrefs = await page.locator(".kmap-index a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect([...new Set(hrefs)].sort()).toEqual(siteModel().points.map((p) => p.href).sort());
  });

  for (const theme of ["light", "dark"] as const) {
    test(`심각한 접근성 위반이 없다 (${theme})`, async ({ page }) => {
      await presetTheme(page, theme);
      await openMap(page);
      const { violations } = await new AxeBuilder({ page }).include(SECTION).analyze();
      const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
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
    await expect(page.getByRole("region", { name: "고른 분야" }).getByRole("link").first()).toBeVisible();
    await page.getByText("분야별 목록으로 보기").click();
    await expect(page.locator(".kmap-index a").first()).toBeVisible();
    // 눌러도 소용없는 단추는 보이지 않고, 숨은 이름표는 초점 순서에 없다
    await expect(page.locator(".kmap-tools")).toBeHidden();
    await expect(page.locator(".kmap-hint")).not.toContainText("끌면");
    await context.close();
  });

  test("320px 에서 가로로 넘치지 않고, 세로 끌기는 페이지 스크롤에 맡긴다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openMap(page);
    const { overflow, culprits } = await horizontalOverflow(page);
    expect(overflow, culprits.join("\n")).toBe(0);
    await expect(page.locator(".kmap-stage")).toHaveCSS("touch-action", "pan-y pinch-zoom");
    diag.assertClean();
  });

  test("터치에서는 첫 번째 누름에 제목이 뜨고, 두 번째에 그 도구 설명이 열린다", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
    const page = await context.newPage();
    await openMap(page);
    await expect(page.locator(".kmap-hint-touch")).toBeVisible();
    const stage = (await page.locator(".kmap-stage").boundingBox())!;
    // 움직임 줄이기에서는 처음 각도 그대로라 점의 자리를 계산할 수 있다
    const project = modelProjector(VIEWS.model, stage.width, stage.height);
    const spots = siteModel().points.map((d) => project(d.pos));
    const tag = page.locator(".kmap-tag[data-on]");
    let opened: { href: string; x: number; y: number } | null = null;
    for (const spot of spots) {
      const isBare = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("button, a") === null, [stage.x + spot.x, stage.y + spot.y]);
      if (!isBare) continue;
      await page.touchscreen.tap(stage.x + spot.x, stage.y + spot.y);
      // 앞에 겹친 점이 잡힐 수 있으니, 뜬 제목의 주소를 기준으로 삼는다
      const isShown = await tag.waitFor({ timeout: 500 }).then(() => true, () => false);
      if (!isShown) continue;
      opened = { href: (await tag.getAttribute("href"))!, x: stage.x + spot.x, y: stage.y + spot.y };
      break;
    }
    expect(opened).not.toBeNull();
    await expect(tag).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await page.touchscreen.tap(opened!.x, opened!.y);
    await expect(page).toHaveURL(new RegExp(`${opened!.href}$`));
    await context.close();
  });
});
