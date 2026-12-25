/**
 * AI 도구 지도(/ai-map)와 분야 페이지(/ai-map/[field]).
 * 기대값은 화면이 쓰는 자료(content/ai-map)에서 바로 계산한다. 자료가 바뀌어도 테스트를 고치지 않는다.
 */
import { loadMap } from "../src/lib/ai-map/load";
import { recentTools } from "../src/lib/ai-map/select";
import { EMPTY_QUERY, matchTool } from "../src/lib/ai-map/query";
import { briefsOf, LIMIT_NAME, toolHref } from "../src/lib/ai-map/view";
import type { MapQuery } from "../src/lib/ai-map/query";
import { PRODUCTION_ORIGIN } from "./support/site";
import { expect, test, gotoReady, horizontalOverflow, presetTheme, seriousA11yViolations, settleAnimations } from "./support/fixtures";
import type { Page } from "@playwright/test";

const map = loadMap();
const all = map.fields.flatMap(briefsOf);
const [first, second] = map.fields;
const countOf = (patch: Partial<MapQuery>) => all.filter((t) => matchTool(t, { ...EMPTY_QUERY, ...patch }, map.checkedOn)).length;

const chooser = (page: Page) => page.getByRole("navigation", { name: "하려는 일 고르기" });
const answer = (page: Page) => page.getByRole("region", { name: "고르는 법", exact: true });
const detail = (page: Page) => page.getByRole("region", { name: "도구 설명", exact: true });
const rows = (page: Page) => page.locator(".aimap-row:visible");

test.describe("AI 도구 지도", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("첫 화면에 하려는 일을 고르는 칸이 모두 있고, 고르면 상황별 추천과 지도, 주소가 함께 바뀐다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    await expect(page.locator("h1")).toContainText("무슨 일");
    await expect(chooser(page).getByRole("link")).toHaveCount(map.fields.length);
    for (const link of await chooser(page).getByRole("link").all()) await expect(link).toBeInViewport();

    await chooser(page).getByRole("link", { name: second.intent }).click();
    await expect(page).toHaveURL(new RegExp(`/ai-map\\?field=${second.id}$`));
    await expect(chooser(page).locator("[aria-current]")).toContainText(second.intent);
    await expect(answer(page).getByRole("heading", { level: 2 })).toHaveText(second.name);
    await expect(page.locator('.kmap-label[aria-checked="true"]')).toHaveText(second.name);
    const picks = answer(page).locator(".aimap-pick");
    await expect(picks).toHaveCount(second.picks.length);
    for (const [i, p] of second.picks.entries()) {
      await expect(picks.nth(i)).toContainText(p.situation);
      await expect(picks.nth(i)).toContainText(p.why);
      await expect(picks.nth(i)).toContainText(all.find((t) => t.id === p.pick)!.name);
    }
    diag.assertClean();
  });

  test("AI가 아닌 도구도 있다고 첫머리에서 알리고, 그 분야로 바로 갈 수 있다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    await expect(page.locator("h1")).not.toContainText("AI로");
    await page.locator("main header").getByRole("link", { name: "AI가 아니어도 유용한 도구" }).click();
    await expect(page).toHaveURL(/\/ai-map\/useful$/);
    await expect(page.locator("h1")).toContainText("AI 아닌 유용한 도구");
    diag.assertClean();
  });

  test("지도의 이름표로 분야를 옮기면 추천과 고르는 칸이 따라 바뀐다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    await page.locator('.kmap-label[aria-checked="true"]').focus();
    await page.keyboard.press("ArrowRight");
    const name = await page.locator('.kmap-label[aria-checked="true"]').textContent();
    const field = map.fields.find((f) => f.name === name)!;
    await expect(answer(page).getByRole("heading", { level: 2 })).toHaveText(field.name);
    await expect(chooser(page).locator("[aria-current]")).toContainText(field.intent);
    await expect(page).toHaveURL(new RegExp(`field=${field.id}$`));
    diag.assertClean();
  });

  test("추천한 도구를 키보드로 열면 설명으로 초점이 가고, 뒤로 가면 고르는 법으로 돌아온다", async ({ page, diag }) => {
    const pick = first.picks[0];
    const tool = first.tools.find((t) => t.id === pick.pick)!;
    await gotoReady(page, "/ai-map");
    await answer(page).locator(".aimap-pick").first().getByRole("link", { name: tool.name }).press("Enter");
    await expect(page).toHaveURL(new RegExp(`tool=${tool.id}$`));
    const box = detail(page);
    await expect(box.getByRole("heading", { level: 2 })).toHaveText(tool.name);
    await expect(box.getByRole("heading", { level: 2 })).toBeFocused();
    for (const text of [tool.oneLine, tool.useWhen, tool.avoidWhen, tool.price.note, tool.latest!.label, `${tool.verifiedAt.replaceAll("-", ".")} 확인`]) {
      await expect(box).toContainText(text);
    }
    for (const s of tool.sources) await expect(box.locator(`a[href="${s.url}"]`).first()).toBeVisible();
    await expect(answer(page)).toBeHidden();
    await page.goBack();
    await expect(box).toBeHidden();
    await expect(answer(page)).toBeVisible();
    await expect(answer(page).getByRole("heading", { level: 2 })).toBeFocused();
    diag.assertClean();
  });

  test("도구 주소로 바로 들어오면 그 도구가 열리고, 고르는 법으로 돌아갈 수 있다", async ({ page, diag }) => {
    const tool = second.tools[0];
    await gotoReady(page, `/ai-map?field=${second.id}&tool=${tool.id}`);
    await expect(detail(page).getByRole("heading", { level: 2 })).toHaveText(tool.name);
    await expect(detail(page)).toContainText(tool.useWhen);
    await detail(page).getByRole("button", { name: /고르는 법/ }).click();
    await expect(answer(page).getByRole("heading", { level: 2 })).toHaveText(second.name);
    await expect(page).toHaveURL(new RegExp(`\\?field=${second.id}$`));
    diag.assertClean();
  });

  test("분야가 빠진 도구 주소로 들어와도 그 도구의 분야가 열린다", async ({ page, diag }) => {
    const last = map.fields.at(-1)!;
    await gotoReady(page, `/ai-map?tool=${last.tools[0].id}`);
    await expect(detail(page).getByRole("heading", { level: 2 })).toHaveText(last.tools[0].name);
    await expect(detail(page).getByRole("button", { name: `${last.name} 고르는 법` })).toBeVisible();
    await expect(chooser(page).locator("[aria-current]")).toContainText(last.intent);
    diag.assertClean();
  });

  test("지도 이름표를 눌러 분야를 옮긴 뒤 뒤로 가면 앞의 분야로 돌아온다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    await page.locator('.kmap-label[aria-checked="false"]:visible').first().dispatchEvent("click");
    await expect(page).toHaveURL(/field=/);
    await page.goBack();
    await expect(page).toHaveURL(/\/ai-map$/);
    await expect(answer(page).getByRole("heading", { level: 2 })).toHaveText(first.name);
    diag.assertClean();
  });

  test("자세한 설명을 받지 못하면 알리고, 분야 페이지로 가는 길을 남긴다", async ({ page }) => {
    await page.route("**/data.json", (route) => route.abort());
    const tool = first.tools[0];
    await gotoReady(page, `/ai-map?field=${first.id}&tool=${tool.id}`);
    await expect(detail(page)).toContainText(tool.oneLine);
    await expect(detail(page).getByRole("alert")).toContainText("불러오지 못했어요");
    await expect(detail(page).locator(`a[href="${toolHref(first.id, tool.id)}"]`).first()).toBeVisible();
  });

  test("주소에 모르는 분야나 도구가 있어도 첫 분야를 보여 준다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map?field=nowhere&tool=nothing");
    await expect(answer(page).getByRole("heading", { level: 2 })).toHaveText(first.name);
    diag.assertClean();
  });

  test("검색과 거르기가 목록과 주소에 남고, 지우면 전체로 돌아온다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    await expect(rows(page)).toHaveCount(map.toolCount);
    await page.getByRole("button", { name: "무료로 시작" }).click();
    await expect(rows(page)).toHaveCount(countOf({ free: true }));
    await page.getByRole("button", { name: "오픈소스" }).click();
    await expect(rows(page)).toHaveCount(countOf({ free: true, open: true }));
    await expect(page).toHaveURL(/free=1&open=1$/);
    const status = page.getByRole("status").filter({ hasText: "가운데" });
    await expect(status).toContainText(`${map.toolCount}개 가운데 ${countOf({ free: true, open: true })}개`);

    await page.reload();
    await expect(rows(page)).toHaveCount(countOf({ free: true, open: true }));
    await page.getByRole("button", { name: "모두 지우기" }).click();
    await expect(rows(page)).toHaveCount(map.toolCount);

    const box = page.getByRole("searchbox", { name: "도구 찾기" });
    await box.fill("클로드 없는말");
    await expect(rows(page)).toHaveCount(0);
    await expect(page.getByText("검색어를 바꾸거나 거르기를 풀어 보세요")).toBeVisible();
    await box.fill(first.tools[0].name);
    await expect(rows(page)).toHaveCount(countOf({ q: first.tools[0].name }));
    await expect(page).toHaveURL(/q=/);
    diag.assertClean();
  });

  test("비상업, 상업 이용 조건, 한국 제외가 목록에서 문장과 함께 바로 보인다", async ({ page }) => {
    await gotoReady(page, "/ai-map");
    const limited = all.filter((t) => t.limits.length > 0);
    expect(limited.length).toBeGreaterThan(0);
    for (const t of limited) {
      const row = page.locator(`.aimap-row[data-tool="${t.id}"]`);
      for (const limit of t.limits) await expect(row).toContainText(LIMIT_NAME[limit]);
      await expect(row).toContainText(t.limitNote!);
    }
  });

  test("최근 바뀐 것은 날짜가 가까운 순서이고, 정보의 한계를 한 번만 밝힌다", async ({ page }) => {
    await gotoReady(page, "/ai-map");
    const names = await page.locator(".aimap-recent li a").allTextContents();
    expect(names).toEqual(recentTools(map, names.length).map(({ tool }) => tool.name));
    expect(names.length).toBeGreaterThanOrEqual(4);
    await expect(page.getByText("직접 써 보고 쓴 평가는 아니에요")).toHaveCount(1);
    await expect(page.locator("main")).not.toContainText(/써 보니/);
  });

  for (const theme of ["dark", "light"] as const) {
    for (const path of ["/ai-map", `/ai-map?field=${first.id}&tool=${first.tools[0].id}`, "/ai-map/benchmark"]) {
      test(`심각한 접근성 위반이 없다 (${theme}, ${path})`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await gotoReady(page, path);
        if (path.includes("tool=")) await expect(detail(page)).toContainText(first.tools[0].useWhen);
        await settleAnimations(page);
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("AI 도구 지도 (모바일)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("분야를 고르면 추천이 화면 위로 오고, 모든 분야를 단추로 고를 수 있다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    for (const f of map.fields) await expect(chooser(page).getByRole("link", { name: f.intent })).toBeVisible();
    await chooser(page).getByRole("link", { name: map.fields.at(-1)!.intent }).tap();
    await expect(answer(page).getByRole("heading", { level: 2 })).toHaveText(map.fields.at(-1)!.name);
    await expect(answer(page).getByRole("heading", { level: 2 })).toBeInViewport();
    await expect(answer(page).locator(".aimap-pick").first()).toBeInViewport();
    diag.assertClean();
  });

  test("320px 에서 지도, 도구 설명, 분야 페이지가 가로로 넘치지 않는다", async ({ page, diag }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    for (const path of ["/ai-map", `/ai-map?field=${first.id}&tool=${first.tools[0].id}`, ...map.fields.map((f) => `/ai-map/${f.id}`)]) {
      await gotoReady(page, path);
      const { overflow, culprits } = await horizontalOverflow(page);
      expect(overflow, `${path}\n${culprits.join("\n")}`).toBe(0);
    }
    diag.assertClean();
  });
});

test.describe("AI 도구 지도 (자바스크립트 없음)", () => {
  test.use({ javaScriptEnabled: false });

  test("고르는 칸은 분야 페이지로 가는 링크이고, 목록에서 모든 도구를 읽을 수 있다", async ({ page }) => {
    await page.goto("/ai-map");
    for (const f of map.fields) await expect(chooser(page).locator(`a[href="/ai-map/${f.id}"]`)).toBeVisible();
    await expect(rows(page)).toHaveCount(map.toolCount);
    await expect(page.getByRole("searchbox")).toBeHidden();
  });

  test("분야 페이지에서 고르는 법과 모든 도구의 설명, 출처를 읽을 수 있다", async ({ page }) => {
    for (const field of map.fields) {
      await page.goto(`/ai-map/${field.id}`);
      const main = page.locator("main");
      for (const p of field.picks) await expect(main).toContainText(p.situation);
      for (const t of field.tools) {
        const article = page.locator(`article#${t.id}`);
        for (const text of [t.name, t.useWhen, t.avoidWhen, t.korea, t.claim, t.measures, t.misses]) if (text) await expect(article).toContainText(text);
        if (!t.claim) await expect(article).not.toContainText("만든 쪽 주장");
        if (!t.korea) await expect(article.getByText("한국에서 쓰기", { exact: true })).toHaveCount(0);
        if (t.price.tier === "unknown") await expect(article).toContainText("가격 확인 못 함");
        for (const top of t.snapshot?.top ?? []) await expect(article).toContainText(top.name);
        expect(await article.locator(`a[href="${t.sources[0].url}"]`).count(), t.id).toBeGreaterThan(0);
      }
    }
  });
});

test("분야 페이지: 제목과 설명, 정규 주소, 구조화 데이터, 대표 이미지가 있고 도구 id 로 바로 갈 수 있다", async ({ page, request, diag }) => {
  const tool = first.tools.at(-1)!;
  await gotoReady(page, `/ai-map/${first.id}#${tool.id}`);
  await expect(page.locator(`article#${tool.id}`)).toBeInViewport();
  await expect(page).toHaveTitle(new RegExp(first.name));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{40,}/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${PRODUCTION_ORIGIN}/ai-map/${first.id}`);
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await request.get(new URL(image!).pathname)).status()).toBe(200);
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!) as { "@type": string; itemListElement: unknown[] }[];
  expect(data.map((d) => d["@type"]).sort()).toEqual(["BreadcrumbList", "ItemList"]);
  expect(data.find((d) => d["@type"] === "ItemList")!.itemListElement).toHaveLength(first.tools.length);
  diag.assertClean();
});

test("분야 페이지에서 관련 글과 다른 분야로 갈 수 있고, 없는 분야는 404 다", async ({ page, request }) => {
  await gotoReady(page, "/ai-map/computer");
  await expect(page.locator('main a[href="/blog/skydive-computer-use-explained"]').first()).toBeVisible();
  for (const f of map.fields.filter((f) => f.id !== "computer")) expect(await page.locator(`main a[href="/ai-map/${f.id}"]`).count(), f.id).toBeGreaterThan(0);
  expect((await request.get("/ai-map/nowhere")).status()).toBe(404);
});
