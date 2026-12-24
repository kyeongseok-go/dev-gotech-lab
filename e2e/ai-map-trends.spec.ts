/**
 * 요즘 뜨는 오픈소스 — 자료(content/ai-map-trends), 유행한 때를 적는 말, 화면.
 * 기대값은 자료에서 계산한다. 다시 받아도 테스트를 고치지 않는다.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadMap } from "../src/lib/ai-map/load";
import { loadTrends } from "../src/lib/ai-map/load-trends";
import { matchTrend, paceText, spanText, type TrendItem } from "../src/lib/ai-map/trends";
import { expect, gotoReady, horizontalOverflow, presetTheme, seriousA11yViolations, settleAnimations, test } from "./support/fixtures";
import type { Page } from "@playwright/test";

const map = loadMap();
const trends = loadTrends(map);
const items = trends.groups.flatMap((g) => g.items);
const find = (id: string) => items.find((t) => t.id === id)!;

test.describe("뜨는 오픈소스 자료", () => {
  test("20~30개이고, 지도의 도구이거나 무엇인지 따로 적혀 있다", () => {
    expect(items.length).toBeGreaterThanOrEqual(20);
    expect(items.length).toBeLessThanOrEqual(30);
    for (const t of items) {
      expect(t.what, t.id).toBeTruthy();
      if (!t.isOutside) expect(map.fields.some((f) => f.tools.some((tool) => tool.id === t.id)), t.id).toBe(true);
    }
    // AI 도구가 아닌 것은 그렇다고 적는다
    expect(find("argus")).toMatchObject({ isOutside: true, notice: "AI 도구가 아니에요" });
  });

  test("모두 같은 달 축을 쓰고, 유행한 달은 공개한 뒤이며 가장 큰 막대가 100이다", () => {
    for (const t of items) {
      expect(t.heights, t.id).toHaveLength(trends.months.length);
      expect(Math.max(...t.heights), t.id).toBe(100);
      if (t.burst) expect(t.burst.from >= t.opened, t.id).toBe(true);
    }
    for (const { items: list } of trends.groups) {
      const ends = list.map((t) => t.burst?.to ?? "");
      expect(ends).toEqual([...ends].sort().reverse());
    }
  });

  test("유행한 때를 달 단위의 말로 적는다", () => {
    expect(spanText({ from: "2026-03", to: "2026-04", check: "match" })).toBe("2026년 3~4월에 가장 빠르게 늘었어요");
    expect(spanText({ from: "2026-10", to: "2026-10", check: "match" })).toBe("2026년 10월에 가장 빠르게 늘었어요");
    expect(spanText({ from: "2025-12", to: "2026-01", check: "match" })).toBe("2025년 12월~2026년 1월에 가장 빠르게 늘었어요");
    expect(spanText({ from: "2026-01", to: "2026-06", check: "widened" })).toBe("2026년 1~6월 사이에 가장 빠르게 늘었어요");
    expect(spanText(null)).toBe("빠르게 는 달은 확인하지 못했어요");
  });

  test("지금 상태는 숫자로만 적는다", () => {
    expect(paceText(6)).toBe("최근 30일 속도는 가장 빨랐던 때의 6%예요");
    expect(paceText(100)).toBe("최근 30일이 가장 빨라요");
    expect(paceText(null)).toBe("나온 지 30일이 안 됐어요");
  });

  test("틀린 자료는 한국어 메시지로 멈춘다", () => {
    const broken = (list: object, count: object | null) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-map-trends-"));
      fs.writeFileSync(path.join(dir, "list.json"), JSON.stringify({ items: [{ id: "gstack", group: "skill", repo: "a/b", ...list }] }));
      fs.writeFileSync(path.join(dir, "stars.json"), JSON.stringify({ fetchedOn: "2026-12-24", eventsUntil: "2026-12-16", items: count ? { gstack: count, new: count } : {} }));
      return () => loadTrends(map, dir);
    };
    const good = { opened: "2026-03-12", burst: { from: "2026-03", to: "2026-03", check: "match" }, pace: 6, months: { "2026-03": 10 } };
    expect(broken({}, good)).not.toThrow();
    expect(broken({}, null)).toThrow(/gstack: 별 기록이 없습니다/);
    expect(broken({ id: "new" }, good)).toThrow(/new: 지도에 없는 저장소입니다/);
    expect(broken({ repo: "a/b?x" }, good)).toThrow(/저장소 이름/);
    expect(broken({}, { ...good, months: { "2026-13": 1 } })).toThrow(/YYYY-MM/);
  });

  test("지도 밖 저장소도 별명으로 찾는다", () => {
    const ids = (q: string) => items.filter((t) => t.isOutside && matchTrend(t, q)).map((t) => t.id);
    expect(ids("Argus")).toEqual(["argus"]);
    expect(ids("아르고스")).toEqual(["argus"]);
    expect(ids("")).toEqual([]);
  });
});

const section = (page: Page) => page.getByRole("region", { name: "요즘 뜨는 오픈소스" });
const row = (page: Page, t: TrendItem) => section(page).locator(`#trend-${t.id}`);

test.describe("뜨는 오픈소스 화면", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("항목마다 무엇인지, 공개한 때, 유행한 달, 지금 속도가 글로 있고 기준과 받은 날을 밝힌다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    for (const t of items) {
      for (const text of [t.name, t.what, `${t.opened.replace("-", ".")} 공개`, spanText(t.burst), paceText(t.pace)]) await expect(row(page, t)).toContainText(text);
      await expect(row(page, t).getByRole("link").first()).toHaveAttribute("href", t.href);
    }
    await expect(row(page, find("argus"))).toContainText("AI 도구가 아니에요");
    await expect(section(page)).toContainText(trends.fetchedOn.replaceAll("-", "."));
    await expect(section(page)).toContainText("절반");
    await expect(section(page)).toContainText("품질");
    diag.assertClean();
  });

  test("첫 화면에서 뜨는 오픈소스로 바로 가고, 지도 다음에 바로 나온다", async ({ page }) => {
    await gotoReady(page, "/ai-map");
    const jump = page.getByRole("link", { name: /요즘 뜨는 오픈소스/ }).first();
    await expect(jump).toBeInViewport();
    await jump.click();
    await expect(section(page).getByRole("heading", { level: 2 })).toBeInViewport();
    const [trendTop, recentTop] = await Promise.all([section(page), page.locator(".aimap-recent")].map(async (l) => (await l.boundingBox())!.y));
    expect(trendTop).toBeLessThan(recentTop);
  });

  test("맨 위 찾기에 부르는 이름을 치면 바로 아래에 답이 나오고, 키보드로 연다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    const box = page.getByRole("searchbox", { name: "이름으로 찾기" });
    await expect(box).toBeInViewport();
    const hits = page.locator(".mapfind-hits");
    for (const [q, name] of [["매포콕", "mattpocock/skills"], ["보이스 스튜디오", "VoiceStudio"], ["지스택", "gstack"], ["pstack", "pstack"], ["아르고스", "Argus"]]) {
      await box.fill(q);
      await expect(hits.getByRole("link").first()).toContainText(name);
    }
    await box.fill("없는말없는말");
    await expect(hits).toContainText("맞는 이름이 없어요");
    await box.fill("지스택");
    await expect(hits.getByRole("link").first()).toContainText("gstack");
    await hits.getByRole("link").first().press("Enter");
    await expect(page.getByRole("region", { name: "도구 설명", exact: true }).getByRole("heading", { level: 2 })).toHaveText("gstack");
    await expect(hits).toBeHidden();
    diag.assertClean();
  });

  test("홈에서 이름을 치면 지도에서 답이 열려 있고, 뜨는 오픈소스로 바로 갈 수 있다", async ({ page, diag }) => {
    await gotoReady(page, "/");
    const fig = page.locator('section[aria-labelledby="map-title"]');
    await fig.getByRole("searchbox", { name: "이름으로 찾기" }).fill("매포콕");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/ai-map\?q=/);
    await expect(page.locator(".mapfind-hits").getByRole("link").first()).toContainText("mattpocock/skills");
    await expect(page.locator(".mapfind-hits")).toBeInViewport();
    await page.goto("/");
    await fig.getByRole("link", { name: /요즘 뜨는 오픈소스/ }).click();
    await expect(page).toHaveURL(/\/ai-map#trending$/);
    await expect(section(page).getByRole("heading", { level: 2 })).toBeInViewport();
    diag.assertClean();
  });

  for (const theme of ["dark", "light"] as const) {
    test(`심각한 접근성 위반이 없다 (${theme})`, async ({ page }) => {
      await presetTheme(page, theme);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await gotoReady(page, "/ai-map?q=argus");
      await expect(page.locator(".mapfind-hits")).toBeVisible();
      await settleAnimations(page);
      expect(await seriousA11yViolations(page)).toEqual([]);
    });
  }
});

test.describe("뜨는 오픈소스 (좁은 화면)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("처음에는 묶음마다 몇 개만 보이고, 단추로 모두 펼치며, 주소로 온 항목은 펼치지 않아도 보인다", async ({ page, diag }) => {
    await gotoReady(page, "/ai-map");
    const [group] = trends.groups;
    const list = section(page).getByRole("list", { name: group.name });
    const before = await list.locator("> li:visible").count();
    expect(before).toBeLessThan(group.items.length);
    await section(page).getByRole("button", { name: new RegExp(`${group.name}.*더 보기`) }).click();
    await expect(list.locator("> li:visible")).toHaveCount(group.items.length);
    await gotoReady(page, `/ai-map#trend-${group.items.at(-1)!.id}`);
    await expect(row(page, group.items.at(-1)!)).toBeVisible();
    diag.assertClean();
  });

  for (const width of [320, 390]) {
    test(`${width}px 에서 가로로 넘치지 않는다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 780 });
      for (const path of ["/ai-map?q=스킬", "/"]) {
        await gotoReady(page, path);
        const { overflow, culprits } = await horizontalOverflow(page);
        expect(overflow, `${path}\n${culprits.join("\n")}`).toBe(0);
      }
    });
  }
});

test.describe("뜨는 오픈소스 (자바스크립트 없음)", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test("모든 항목을 읽을 수 있고, 듣지 않는 단추는 없다", async ({ page }) => {
    await page.goto("/ai-map");
    for (const t of items) await expect(row(page, t)).toBeVisible();
    await expect(section(page).getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("searchbox")).toHaveCount(0);
  });
});
