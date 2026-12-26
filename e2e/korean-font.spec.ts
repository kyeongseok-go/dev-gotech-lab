/**
 * 본문 글꼴 — 우리 주소에서 두 파일(원본 그대로인 영문 조각, 사이트에 쓰인 한글·기호만 담은 Gotechy Sans)을 받고,
 * 거기 없는 글자는 전처럼 CDN 의 Pretendard 조각이 맡는다.
 * 글꼴과 선언은 pnpm font(scripts/korean-font/build.py)가 만든다. 새 글에 처음 나오는 글자가 있어도 이 시험은 통과해야 한다.
 */
import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, gotoReady, test } from "./support/fixtures";

const ROOT = path.resolve(__dirname, "..");
const CSS = fs.readFileSync(path.join(ROOT, "src/app/korean-font.css"), "utf8");
const FONT_URLS = [...CSS.matchAll(/url\("([^"]+)"\)/g)].map(([, url]) => url);
const OWN = "Gotechy Sans";
const FALLBACK = "Pretendard Variable";
const CDN_FONT = /cdn\.jsdelivr\.net\/.*\.woff2$/;
const MAX_FONT_KB = 220;

/** 선언마다 담은 글자의 범위. 차례는 영문 조각, 한글·기호 */
const [LATIN, KOREAN] = [...CSS.matchAll(/unicode-range:([^;]+);/g)].map(([, value]) =>
  [...value.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/g)].map(([, first, last]) => [parseInt(first, 16), parseInt(last ?? first, 16)] as const),
);
const isIncluded = (char: string) => [...LATIN, ...KOREAN].some(([first, last]) => char.codePointAt(0)! >= first && char.codePointAt(0)! <= last);
const KOREAN_CHARS = KOREAN.flatMap(([first, last]) => Array.from({ length: last - first + 1 }, (_, i) => String.fromCodePoint(first + i)));
/** 지금 글꼴에 없는 한글 둘. 글꼴을 다시 만들어도 시험이 낡지 않게 그때그때 고른다 */
const RARE = [..."뷁쀍쀏뛟쮋훽퓛"].filter((char) => !isIncluded(char)).slice(0, 2).join("");

/** 화면에 글자를 넣고, 브라우저가 실제로 어느 글꼴로 몇 글자를 그렸는지 묻는다 */
async function fontsUsedFor(page: Page, text: string): Promise<Record<string, number>> {
  await page.evaluate((value) => {
    document.getElementById("font-probe")?.remove();
    const probe = Object.assign(document.createElement("p"), { id: "font-probe", textContent: value });
    probe.style.cssText = "font-family: var(--font-body); font-weight: 400; overflow-wrap: anywhere";
    const main = document.getElementById("main")!;
    main.insertBefore(probe, main.firstChild);
  }, text);
  await page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await document.fonts.ready;
  });
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument");
  const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#font-probe" });
  const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
  await client.detach();
  return Object.fromEntries(fonts.map((font) => [font.familyName, font.glyphCount]));
}

function watchFonts(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (req) => { if (req.resourceType() === "font") urls.push(req.url()); });
  return urls;
}

test.describe("파일", () => {
  test("선언이 가리키는 두 파일만 있고, 라이선스 전문이 나란히 있다", () => {
    const files = FONT_URLS.map((url) => path.join(ROOT, "public", url));
    const folder = path.dirname(files[0]);
    expect(files).toHaveLength(2);
    expect(fs.readdirSync(folder).sort()).toEqual([...files.map((file) => path.basename(file)), "OFL.txt"].sort());
    expect(files.reduce((sum, file) => sum + fs.statSync(file).size, 0) / 1000).toBeLessThanOrEqual(MAX_FONT_KB);
    const license = fs.readFileSync(path.join(folder, "OFL.txt"), "utf8");
    expect(license).toContain("with Reserved Font Name 'Pretendard'.");
    expect(license).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });

  test("수정본이라 예약된 이름을 쓰지 않고, 늦게 와도 글이 먼저 보인다", () => {
    expect(CSS).toContain(`font-family: "${OWN}"`);
    for (const reserved of ["Pretendard", "Source", "Inter", "M PLUS 1"]) expect(OWN).not.toContain(reserved);
    expect(CSS.match(/font-display: swap/g)).toHaveLength(2);
    // 굵기 범위가 다르면 브라우저가 두 선언을 한 글꼴로 묶지 않아 한쪽이 빠진다
    expect(new Set(CSS.match(/font-weight: [^;]+/g)).size).toBe(1);
  });
});

test.describe("화면", () => {
  test("담은 한글과 기호는 모두 새 글꼴로 그린다", async ({ page }) => {
    await gotoReady(page, "/about");
    const visible = KOREAN_CHARS.filter((char) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(char));
    expect(visible.length).toBeGreaterThan(1000);
    const used = await fontsUsedFor(page, visible.join(""));
    expect(Object.keys(used)).toEqual([OWN]);
  });

  for (const route of ["/blog", "/blog/hello-world", "/card-news"]) {
    test(`${route}: 두 파일은 한 번씩만 받고, 조각은 없는 글자가 있을 때만 받는다`, async ({ page }) => {
      const fonts = watchFonts(page);
      await gotoReady(page, route);
      await page.waitForLoadState("networkidle");
      const text = await page.evaluate(() => document.body.innerText);
      const missing = [...new Set(text)].filter((char) => /\p{Script=Hangul}/u.test(char) && !isIncluded(char));
      test.info().annotations.push({ type: "글꼴에 없는 한글", description: missing.join("") || "없음" });
      for (const own of FONT_URLS) expect(fonts.filter((url) => url.endsWith(own)), own).toHaveLength(1);
      if (missing.length === 0) expect(fonts.filter((url) => CDN_FONT.test(url))).toEqual([]);
    });
  }

  test("없는 글자는 저절로 Pretendard 조각을 받아 그린다", async ({ page }) => {
    expect(RARE).toHaveLength(2);
    const fonts = watchFonts(page);
    await gotoReady(page, "/about");
    await page.waitForLoadState("networkidle");
    const before = fonts.filter((url) => CDN_FONT.test(url)).length;
    const used = await fontsUsedFor(page, `한글${RARE}`);
    expect(used).toEqual({ [OWN]: 2, [FALLBACK]: 2 });
    expect(fonts.filter((url) => CDN_FONT.test(url)).length).toBeGreaterThan(before);
  });

  test("우리 파일을 받지 못하면 전처럼 Pretendard 조각으로 그린다", async ({ page }) => {
    await page.route("**/fonts/gotechy-sans/**", (route) => route.abort());
    await gotoReady(page, "/about");
    expect(await fontsUsedFor(page, "가나다")).toEqual({ [FALLBACK]: 3 });
  });

  test("조각을 받지 못해도 담은 글자는 새 글꼴로 보인다", async ({ page }) => {
    await page.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
    await gotoReady(page, "/about");
    const used = await fontsUsedFor(page, `한글${RARE}`);
    expect(used[OWN]).toBe(2);
    expect(used[FALLBACK]).toBeUndefined();
  });
});
