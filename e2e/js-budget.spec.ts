/**
 * 첫 화면 자바스크립트 용량 — 화면을 열고 스크롤이나 누르기 없이 잠잠해질 때까지 받은 우리 스크립트의 합.
 * 상한은 scripts/js-budget.json 에 있다. 서버마다 압축이 달라 받은 내용을 여기서 gzip 으로 다시 줄여 잰다.
 * 화면에 보이는 링크를 Next 가 미리 받는 것은 막는다. 다른 화면의 조각이라 이 화면의 무게가 아니고, 잴 때마다 양이 달라진다.
 */
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { expect, gotoReady, test } from "./support/fixtures";
import { ALL_ROUTES } from "./support/site";

const LIMITS_KB: Record<string, number> = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "..", "scripts", "js-budget.json"), "utf8"),
).limitsKB;
const LISTED = 5;
const QUIET_MS = 1500;

/** 받은 스크립트마다 gzip 크기(KB). 같은 파일은 한 번만 센다 */
async function firstScreenScripts(page: Page, route: string): Promise<{ name: string; kb: number }[]> {
  const bodies = new Map<string, Promise<Buffer>>();
  page.on("response", (res) => {
    const url = new URL(res.url());
    if (res.request().resourceType() !== "script" || url.origin !== new URL(page.url()).origin) return;
    if (!bodies.has(url.pathname)) bodies.set(url.pathname, res.body());
  });
  await page.route((url) => url.searchParams.has("_rsc"), (request) => request.abort());
  await gotoReady(page, route);
  // 3D 지도 엔진처럼 화면이 그려진 뒤에 부르는 조각도 센다. 새 스크립트가 더 오지 않을 때까지 본다
  for (let seen = -1; seen !== bodies.size; ) {
    seen = bodies.size;
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(QUIET_MS);
  }
  const sizes = [...bodies].map(async ([name, body]) => ({ name, kb: gzipSync(await body).length / 1024 }));
  return (await Promise.all(sizes)).sort((a, b) => b.kb - a.kb);
}

test.use({ viewport: { width: 1440, height: 900 } });

for (const [route, limit] of Object.entries(LIMITS_KB)) {
  test(`${route}: 첫 화면 자바스크립트가 gzip ${limit}KB 이하다`, async ({ page }) => {
    expect(ALL_ROUTES, "상한 목록에 없어진 화면이 있다").toContain(route);
    const scripts = await firstScreenScripts(page, route);
    const total = scripts.reduce((sum, { kb }) => sum + kb, 0);
    const heaviest = scripts.slice(0, LISTED).map(({ name, kb }) => `${kb.toFixed(1)}KB ${name}`);
    console.log(`[js-budget] ${route} ${total.toFixed(1)}KB / ${limit}KB (${scripts.length}개)`);
    expect(total, "스크립트를 하나도 재지 못했다").toBeGreaterThan(0);
    expect(total, `큰 것부터:\n${heaviest.join("\n")}`).toBeLessThanOrEqual(limit);
  });
}
