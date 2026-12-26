/**
 * 보안 헤더 — 정책 자체, 정적 파일용 public/_headers, 그리고 실제 화면에서 막히는 것이 없는지.
 * 운영과 같은 OpenNext 런타임에서 헤더가 붙는지는 e2e/runtime-cost.spec.ts 가 CI 에서 함께 본다.
 */
import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { beaconAttributes } from "../src/lib/security/beacon";
import { buildCsp, CSP_SOURCES, securityHeaders } from "../src/lib/security/headers";
import { expect, gotoReady, presetTheme, scrollThrough, test } from "./support/fixtures";
import { collectCspViolations, headerProblems } from "./support/security";
import { ALL_ROUTES, blogRoutes, cards } from "./support/site";

const ROOT = path.resolve(__dirname, "..");
const directives = (csp: string) => new Map(csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));

test.describe("정책", () => {
  test("바깥 스크립트는 방문 분석 하나만 받고, 끼워 넣기와 플러그인은 막는다", () => {
    const csp = directives(buildCsp());
    expect(csp.get("script-src")).toEqual(["'self'", "'unsafe-inline'", CSP_SOURCES.beaconScript]);
    expect(csp.get("script-src-attr")).toEqual(["'none'"]);
    for (const name of ["frame-src", "object-src", "frame-ancestors"]) expect(csp.get(name), name).toEqual(["'none'"]);
    expect(csp.get("base-uri")).toEqual(["'self'"]);
    expect(csp.get("form-action")).toEqual(["'self'"]);
  });

  test("글꼴 CDN 은 스타일과 글꼴에만 열려 있다", () => {
    const allowed = [...directives(buildCsp())].filter(([, sources]) => sources.includes(CSP_SOURCES.fontCdn)).map(([name]) => name);
    expect(allowed).toEqual(["style-src", "font-src"]);
  });

  test("정적 파일용 public/_headers 가 페이지 헤더와 같다", () => {
    const text = fs.readFileSync(path.join(ROOT, "public", "_headers"), "utf8");
    const block = text.split(/\n(?=\/)/).find((b) => b.startsWith("/*\n")) ?? "";
    const rules = block
      .split("\n")
      .slice(1)
      .filter((line) => /^\s+\S/.test(line))
      .map((line) => line.trim());
    expect(rules).toEqual(securityHeaders().map(({ key, value }) => `${key}: ${value}`));
    // Cloudflare 는 한 줄이 2,000자를 넘으면 그 규칙을 버린다
    expect(Math.max(...text.split("\n").map((line) => line.length))).toBeLessThanOrEqual(2000);
  });
});

test.describe("방문 분석 비컨", () => {
  test("토큰이 없거나 빈칸뿐이면 아무것도 넣지 않는다", () => {
    for (const token of [undefined, "", "  "]) expect(beaconAttributes(token)).toBeNull();
  });

  test("토큰이 있으면 CSP 가 허락한 주소의 스크립트를 넣는다", () => {
    const attributes = beaconAttributes(" abc123 ");
    expect(attributes?.src).toBe(`${CSP_SOURCES.beaconScript}/beacon.min.js`);
    expect(JSON.parse(attributes?.["data-cf-beacon"] ?? "")).toEqual({ token: "abc123" });
  });
});

/** 카드 상세는 틀이 하나라 최신, 가운데, 가장 오래된 카드만 본다 */
const CARD_SAMPLES = [cards[0], cards[Math.floor(cards.length / 2)], cards[cards.length - 1]].map((c) => `/card-news/${c.id}`);
const PAGES = [...ALL_ROUTES.filter((r) => !r.startsWith("/card-news/")), ...CARD_SAMPLES];

/** 본문에서 누를 수 있는 것을 한 번씩 모두 누른다. 누른 수를 돌려준다 */
async function pressEverything(page: Page): Promise<number> {
  const targets = page.locator("#main").locator("button, [role=button], [role=radio], [role=tab], input[type=radio], input[type=checkbox], summary");
  let pressed = 0;
  for (let i = 0; i < (await targets.count()); i++) {
    const target = targets.nth(i);
    if (!(await target.isVisible()) || !(await target.isEnabled())) continue;
    await target.dispatchEvent("click");
    pressed++;
  }
  return pressed;
}

test.describe("화면", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const route of PAGES) {
    test(`${route}: 끝까지 내리고 눌러도 CSP 에 막히는 것이 없다`, async ({ page }) => {
      const violations = await collectCspViolations(page);
      await presetTheme(page, "light");
      await gotoReady(page, route);
      await scrollThrough(page);
      const pressed = await pressEverything(page);
      await page.waitForLoadState("networkidle");
      test.info().annotations.push({ type: "누른 단추", description: String(pressed) });
      if (blogRoutes.includes(route)) {
        // 막힌 글꼴은 조용히 대체 글꼴로 바뀐다
        expect(await page.evaluate(() => [...document.fonts].some((f) => /Gotechy Sans|Pretendard/.test(f.family) && f.status === "loaded"))).toBe(true);
      }
      expect(violations, violations.join("\n")).toEqual([]);
    });
  }

  test("정책이 실제로 걸려 있다: 허락하지 않은 스크립트, 프레임, 인라인 처리기, 연결은 막힌다", async ({ page }) => {
    const violations = await collectCspViolations(page);
    await gotoReady(page, "/about");
    await page.evaluate(async () => {
      const script = Object.assign(document.createElement("script"), { src: "https://example.com/x.js" });
      const frame = Object.assign(document.createElement("iframe"), { src: "https://example.com/" });
      const button = document.createElement("button");
      button.setAttribute("onclick", "window.__ran = true");
      for (const element of [script, frame, button]) document.body.appendChild(element);
      button.click();
      await fetch("https://example.com/").catch(() => undefined);
    });
    await expect.poll(() => violations.map((v) => v.split(" ")[1]).sort()).toEqual(["connect-src", "frame-src", "script-src-attr", "script-src-elem"]);
    expect(await page.evaluate(() => "__ran" in window)).toBe(false);
  });
});

test("페이지, RSS, 사이트맵, 자료 파일, 정적 파일, 404 에 보안 헤더가 한 번씩 붙는다", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const script = html.match(/\/_next\/static\/[^"']+\.js/)?.[0];
  expect(script, "홈에서 자바스크립트 주소를 찾지 못했다").toBeTruthy();
  const routes = ["/", "/blog", blogRoutes[0], "/rss.xml", "/sitemap.xml", "/robots.txt", "/card-news/index.json", "/favicon.svg", script as string, "/no-such-page"];
  const problems: string[] = [];
  for (const route of routes) {
    const res = await request.get(route);
    problems.push(...headerProblems(route, (name) => res.headers()[name]));
  }
  expect(problems, problems.join("\n")).toEqual([]);
});
