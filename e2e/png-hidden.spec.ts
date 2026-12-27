/** 투명 PNG 해설 글: 알파만 올려 보는 그림, 내 PNG 를 브라우저 안에서 확인하고 지우는 도구 */
import { readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import type { Locator, Page } from "@playwright/test";
import { readPng } from "../src/lib/png/file";
import { inspectPng } from "../src/lib/png/hidden";
import { type OpenedPng, openPng, pointReader } from "../src/lib/png/pixels";
import { cleanedText, cleanName, describeHeader, extrasText, reportOf, savedText, shareText } from "../src/lib/png/words";
import { explainSpot, SAMPLE, SAMPLE_NOTE, spotRow, SPOTS } from "../src/lib/png-sample";
import { buildGraph, topicsFor } from "../src/lib/graph/build-graph";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { leakyPng, makePng } from "./support/png-maker";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "transparent-png-hidden-background-explained";
const POST = `/blog/${SLUG}`;
const STAGE = "알파만 올려 숨은 배경 보기";
const CHECKER = "내 PNG에 숨은 배경 확인하기";
const CLEAN = "숨은 색 지우기";
const SAVE = "지운 파일 내려받기";
const SAMPLE_BUTTON = "위의 시험 그림으로 해 보기";

const open = async (bytes: Uint8Array) => openPng(readPng(new Uint8Array(bytes)));
const sampleBytes = () => new Uint8Array(readFileSync(`public${SAMPLE.file}`));
const pngFile = (name: string, bytes: Uint8Array) => ({ name, mimeType: "image/png", buffer: Buffer.from(bytes) });

async function openChecker(page: Page): Promise<Locator> {
  await page.goto(POST);
  await waitForHydration(page);
  return page.getByRole("figure", { name: CHECKER });
}
const pick = (lab: Locator, name: string, bytes: Uint8Array) => lab.locator("input[type=file]").setInputFiles(pngFile(name, bytes));

async function download(page: Page, lab: Locator): Promise<{ name: string; bytes: Uint8Array }> {
  const waiting = page.waitForEvent("download");
  await lab.getByRole("link", { name: SAVE }).press("Enter");
  const saved = await waiting;
  return { name: saved.suggestedFilename(), bytes: new Uint8Array(readFileSync(await saved.path())) };
}

/** 남겨야 할 점이 원본과 다르거나, 지워야 할 점(알파가 cut 미만)이 0이 아닌 자리의 수 */
function wrongPixels(was: OpenedPng, now: OpenedPng, cut: number): number {
  const [before, after] = [pointReader(was), pointReader(now)];
  let wrong = 0;
  for (let y = 0; y < was.header.height; y++) for (let x = 0; x < was.header.width; x++) {
    const [old, made] = [before(x, y), after(x, y)];
    const kept = old.a < cut ? 0 : 1;
    if (made.r !== old.r * kept || made.g !== old.g * kept || made.b !== old.b * kept || made.a !== old.a * kept) wrong++;
  }
  return wrong;
}

/** 캔버스에서 (x, y) 비율 자리의 색 */
const colourAt = (canvas: Locator, x: number, y: number) =>
  canvas.evaluate((el: HTMLCanvasElement, [x, y]) => [...el.getContext("2d")!.getImageData(Math.floor(x * el.width), Math.floor(y * el.height), 1, 1).data], [x, y]);

test.describe("시험 그림", () => {
  test("짚은 세 점의 값과 투명도가 실제 파일과 같다", async () => {
    const file = await open(sampleBytes());
    expect([file.header.width, file.header.height]).toEqual([SAMPLE.width, SAMPLE.height]);
    const at = pointReader(file);
    for (const { x, y, rgb: [r, g, b], id } of SPOTS) expect(at(x, y), id).toEqual({ r, g, b, a: 0 });
    expect(await inspectPng(file)).toMatchObject({ clear: 364_501, coloured: 364_498, faint: 16_556, extras: [], tail: 0 });
  });

  test("그림 파일은 작다", () => {
    for (const [path, limit] of [[SAMPLE.seen, 60], [SAMPLE.bared, 80], [SAMPLE.file, 800]] as const) expect(statSync(`public${path}`).size, path).toBeLessThan(limit * 1024);
  });
});

test("결과를 옮긴 말: 몫을 뭉개지 않고, 못 본 자료와 버린 자료를 밝힌다", () => {
  expect(shareText(1, 100_000)).toBe("0.1% 미만");
  expect(shareText(99_999, 100_000)).toBe("99.9% 이상");
  expect(shareText(5, 5)).toBe("100%");
  const found = { total: 9, clear: 4, coloured: 3, isFlat: false, faint: 0, extras: ["iCCP", "eXIf"], tail: 7 };
  expect(reportOf(found).body).toContain("4개 가운데 3개(75%)");
  expect(reportOf({ ...found, coloured: 0 })).toEqual({ title: "투명한 점에 남은 색이 없어요", body: "투명한 점 4개의 색이 모두 0이에요." });
  // 거의 안 보이는 점이 있으면 제목부터 깨끗하다고 읽히지 않는다
  for (const some of [{ clear: 0, coloured: 0 }, { coloured: 0 }, { isFlat: true }]) {
    const { title, body } = reportOf({ ...found, ...some, faint: 2 });
    expect(title).toMatch(/거의 안 보이는 점이 있어요$/);
    expect(body).toContain("거의 안 보이는 점 2개에는");
    expect(body).toContain("알파를 모두 올린 그림");
  }
  expect(reportOf({ ...found, faint: 2 }).body).toContain("거의 안 보이는 점 2개에는");
  expect(extrasText(found, true)).toBe("이 파일에는 그림 말고 iCCP, eXIf 묶음도 들어 있어요. 지운 파일에도 그대로 옮겨요. eXIf에는 촬영 위치가 적혀 있을 수 있는데, 이 도구는 그 안을 보지도 지우지도 않아요. 그림이 끝난 뒤에 덧붙은 7바이트는 지운 파일에 옮기지 않아요.");
  // 지울 것이 없는 파일이어도 보지 않은 자료가 있다고 말한다
  expect(extrasText(found, false)).toBe("이 파일에는 그림 말고 iCCP, eXIf 묶음도 들어 있어요. 이 도구는 그 안을 보지 않아요. eXIf에는 촬영 위치가 적혀 있을 수 있어요. 그림이 끝난 뒤에는 7바이트가 덧붙어 있는데, 무엇인지는 이 도구로 알 수 없어요.");
  expect(extrasText({ ...found, extras: [], tail: 0 }, false)).toBe("");
  expect(cleanName("내 사진.PNG")).toBe("내 사진-clean.png");
  expect(savedText(2_281_380, 460_522)).toBe("2.3MB → 461KB, 원본보다 80% 작아요.");
  expect(savedText(100_000, 104_000)).toContain("4% 커요");
});

test.describe("알파 손잡이", () => {
  test("키보드로 알파를 내리면 배경이 사라지고 색 숫자는 그대로다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: STAGE });
    const slider = lab.getByRole("slider", { name: "투명한 점의 알파" });
    const numbers = () => lab.locator(".alpha-numbers > span:not(.alpha-swatch)").evaluateAll((els) => els.map((el) => el.lastChild!.textContent));
    await expect(slider).toHaveValue("255");
    await expect(lab.locator(".alpha-bared")).toHaveCSS("opacity", "1");
    await lab.getByRole("radio", { name: SPOTS[0].name }).focus();
    for (const [i, spot] of SPOTS.entries()) {
      if (i > 0) await page.keyboard.press("ArrowRight");
      await expect(lab.getByRole("status")).toHaveText(explainSpot(spot, 255));
      expect(await numbers()).toEqual([...spot.rgb.map(String), "255"]);
    }
    await slider.focus();
    await page.keyboard.press("Home");
    await expect(lab.locator(".alpha-bared")).toHaveCSS("opacity", "0");
    await expect(slider).toHaveAttribute("aria-valuetext", "알파 0, 배경이 안 보임");
    await expect(lab.getByRole("status")).toHaveText(explainSpot(SPOTS[2], 0));
    expect(await numbers()).toEqual([...SPOTS[2].rgb.map(String), "0"]);
    diag.assertClean("알파 손잡이");
  });
});

test.describe("내 PNG 확인", () => {
  test("고른 파일의 숨은 색을 보여 주고, 지운 파일은 보이는 점이 하나도 다르지 않다", async ({ page, diag }) => {
    const lab = await openChecker(page);
    const before = leakyPng(200, 120, { before: [["gAMA", Uint8Array.of(0, 0, 177, 143)]] });
    const was = await open(before);
    await pick(lab, "내 방.png", before);
    const report = reportOf(await inspectPng(was));
    await expect(lab.getByRole("status")).toHaveText(`${report.title}. ${report.body}`);
    await expect(lab).toContainText(`내 방.png, ${describeHeader(was.header)}`);
    // 보이는 그림은 투명하고, 알파를 올린 그림에는 파일에 적힌 색이 나온다
    const canvases = lab.locator("canvas");
    expect((await colourAt(canvases.nth(0), 0.9, 0.5))[3]).toBe(0);
    const point = pointReader(was)(180, 60);
    expect(await colourAt(canvases.nth(1), 0.9, 0.5)).toEqual([point.r, point.g, point.b, 255]);

    await lab.getByRole("button", { name: CLEAN }).press("Enter");
    await expect(lab.getByRole("status")).toContainText("숨은 색을 지웠어요");
    expect(await colourAt(canvases.nth(2), 0.9, 0.5)).toEqual([0, 0, 0, 255]);
    const { name, bytes } = await download(page, lab);
    expect(name).toBe("내 방-clean.png");
    await expect(lab).toContainText(savedText(before.length, bytes.length));
    const now = await open(bytes);
    expect(wrongPixels(was, now, 1)).toBe(0);
    expect(now.chunks.map(({ type }) => type)).toEqual(["IHDR", "gAMA", "IDAT", "IEND"]);
    // 받은 파일을 다시 넣으면 남은 색이 없다고 한다
    await pick(lab, name, bytes);
    await expect(lab.getByRole("status")).toContainText("투명한 점에 남은 색이 없어요");
    await expect(lab.getByRole("button", { name: CLEAN })).toHaveCount(0);
    diag.assertClean("내 PNG 확인");
  });

  test("고르고 지우고 내려받는 동안 네트워크 요청이 하나도 없다", async ({ page, context }) => {
    const lab = await openChecker(page);
    await page.waitForLoadState("networkidle");
    // 글의 그림은 화면에 들어올 때 받으므로, 먼저 끝까지 내려 다 받게 한다
    for (const image of await page.locator("img[loading=lazy]").all()) await image.scrollIntoViewIfNeeded();
    // 화면에 링크가 들어오면 사이트가 그 글을 미리 받는다(도구와 상관없음). 도구 앞으로 돌아와 3초 동안 조용해진 뒤부터 모든 요청을 센다
    await lab.scrollIntoViewIfNeeded();
    const asked: string[] = [];
    let last = Date.now();
    context.on("request", (request) => {
      if (request.url().startsWith("blob:")) return;
      last = Date.now();
      asked.push(`${request.method()} ${request.url()}`);
    });
    await expect.poll(() => Date.now() - last, { timeout: 30_000 }).toBeGreaterThan(3000);
    asked.length = 0;
    page.on("websocket", (socket) => asked.push(socket.url()));
    // 신호 보내기(sendBeacon)도 센다
    await page.evaluate(() => { const send = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = (...args) => { document.title = "신호를 보냄"; return send(...args); }; });
    // 인터넷이 끊겨도 된다
    await context.setOffline(true);
    await pick(lab, "a.png", leakyPng(64, 64));
    await lab.getByRole("button", { name: CLEAN }).click();
    await expect(lab.getByRole("link", { name: SAVE })).toBeVisible();
    await download(page, lab);
    await pick(lab, "b.png", new Uint8Array([1, 2, 3]));
    await expect(lab.getByRole("status")).toContainText("PNG 파일이 아니에요");
    await context.setOffline(false);
    await page.waitForTimeout(1000);
    expect(asked).toEqual([]);
    expect(await page.title()).not.toBe("신호를 보냄");
  });

  test("시험 그림 단추로 방이 나오고, 옅은 점까지 지울 수 있다", async ({ page }) => {
    const lab = await openChecker(page);
    await lab.getByRole("button", { name: SAMPLE_BUTTON }).press("Enter");
    await expect(lab.getByRole("status")).toContainText("364,501개 가운데 364,498개(99.9% 이상)");
    const { x, y, rgb } = SPOTS[0];
    const spot = [(x + 0.5) / SAMPLE.width, (y + 0.5) / SAMPLE.height] as const;
    expect(await colourAt(lab.locator("canvas").nth(1), ...spot)).toEqual([...rgb, 255]);
    await lab.getByRole("button", { name: CLEAN }).click();
    await expect(lab.getByRole("status")).toHaveText(cleanedText(16_556));
    await expect(lab.getByRole("status")).toContainText("거의 안 보이는 점 16,556개는 남아 있으니");
    const plain = await inspectPng(await open((await download(page, lab)).bytes));
    expect(plain).toMatchObject({ coloured: 0, faint: 16_556 });
    await lab.getByRole("checkbox", { name: /거의 안 보이는 점/ }).check({ force: true });
    await lab.getByRole("button", { name: CLEAN }).click();
    await expect(lab).toContainText("거의 안 보이던 점을 뺀 나머지 점이 원본과 모두 같았어요");
    const { bytes } = await download(page, lab);
    expect(await inspectPng(await open(bytes))).toMatchObject({ coloured: 0, faint: 0, clear: 364_501 + 16_556 });
    expect(wrongPixels(await open(sampleBytes()), await open(bytes), 13)).toBe(0);
  });

  test("투명한 점이 비어 있어도 옅은 점과 덧붙은 자료가 있으면 알린다", async ({ page }) => {
    const lab = await openChecker(page);
    // 배경이 알파 1로 통째로 남은 그림
    await pick(lab, "faint.png", leakyPng(40, 30, { at: (x, y) => [x * 5, y * 7, 90, x < 20 ? 255 : 1] }));
    await expect(lab.getByRole("status")).toContainText("거의 안 보이는 점이 있어요");
    await expect(lab.getByRole("status")).not.toContainText("숨은 색도 없어요");
    await expect(lab.getByRole("checkbox", { name: /거의 안 보이는 점/ })).toBeVisible();
    // 그림은 깨끗하지만 뒤에 다른 자료가 붙은 파일
    await pick(lab, "tail.png", leakyPng(40, 30, { at: (x) => (x < 20 ? [9, 9, 9, 255] : [0, 0, 0, 0]), tail: new Uint8Array(500) }));
    await expect(lab.getByRole("status")).toContainText("투명한 점에 남은 색이 없어요");
    await expect(lab).toContainText("500바이트가 덧붙어 있는데");
    await expect(lab.getByRole("button", { name: CLEAN })).toHaveCount(0);
  });

  test("끌어다 놓아도 된다", async ({ page }) => {
    const lab = await openChecker(page);
    const data = await page.evaluateHandle((bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], "drop.png", { type: "image/png" }));
      return transfer;
    }, [...leakyPng(40, 30)]);
    const zone = lab.locator(".png-drop");
    await zone.dispatchEvent("dragover", { dataTransfer: data });
    await expect(zone).toHaveAttribute("data-over", "true");
    await zone.dispatchEvent("drop", { dataTransfer: data });
    await expect(lab).toContainText("drop.png, 40×30점, RGBA 8비트");
    await expect(zone).not.toHaveAttribute("data-over");
  });

  test("못 읽은 파일은 까닭을 말하고, 앞 결과를 남겨 두지 않으며, 깨끗하다고 하지 않는다", async ({ page }) => {
    const lab = await openChecker(page);
    const refuse = async (name: string, bytes: Uint8Array, reason: string) => {
      await pick(lab, "good.png", leakyPng(20, 20));
      await expect(lab.locator("canvas")).toHaveCount(2);
      await pick(lab, name, bytes);
      await expect(lab.getByRole("status")).toContainText(reason);
      await expect(lab.getByRole("status")).not.toContainText("남은 색이 없어요");
      await expect(lab.locator("canvas")).toHaveCount(0);
    };
    await refuse("moving.png", leakyPng(8, 8, { before: [["acTL", new Uint8Array(8)]] }), "아직 못 읽습니다");
    await refuse("photo.png", Uint8Array.of(0xff, 0xd8, 0xff, 0xe0), "JPEG 파일이에요");
    await refuse("cut.png", leakyPng().slice(0, 100), "끊겼거나 깨져");
    await refuse("big.png", new Uint8Array(30 * 1024 * 1024 + 1), "30MB보다 커요");
    const wide = makePng({ width: 9000, height: 9000, depth: 1, colour: 0, at: () => [0] }).slice();
    expect(readPng(wide as Uint8Array<ArrayBuffer>).header.width).toBe(9000);
    await pick(lab, "wide.png", wide);
    await expect(lab.getByRole("status")).toContainText("완전히 투명한 점이 없어요");
  });

  test("브라우저에서도 16비트, 팔레트, 인터레이스를 읽는다", async ({ page }) => {
    const lab = await openChecker(page);
    const at = (x: number, y: number) => [x * 2000, y * 3000, 500, x < 8 ? 65535 : 0];
    await pick(lab, "deep.png", makePng({ width: 16, height: 16, depth: 16, colour: 6, interlaced: true, at }));
    await expect(lab).toContainText("16×16점, RGBA 16비트, 인터레이스");
    await expect(lab.getByRole("status")).toContainText("투명한 점에 색이 남아 있어요");
    await pick(lab, "table.png", makePng({ width: 16, height: 16, depth: 4, colour: 3, at: (x) => [x], before: [["PLTE", new Uint8Array(48).fill(90)], ["tRNS", Uint8Array.of(0, 0)]] }));
    await expect(lab.getByRole("status")).toContainText("한 가지 색만 남아 있어요");
  });

  test("시험 그림을 받지 못하면 까닭을 알린다", async ({ page }) => {
    await page.route(`**${SAMPLE.file}`, (route) => route.fulfill({ status: 503 }));
    const lab = await openChecker(page);
    await lab.getByRole("button", { name: SAMPLE_BUTTON }).click();
    await expect(lab.getByRole("status")).toContainText("시험 그림을 받지 못했어요");
  });
});

test.describe("화면", () => {
  for (const theme of ["light", "dark"] as const) for (const width of [320, 390, 768, 1440]) {
    test(`${width}px ${theme} 에서 넘치는 것이 없고 접근성 위반이 없다`, async ({ page }) => {
      await presetTheme(page, theme);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      const lab = await openChecker(page);
      const fits = async (label: string) => expect(await horizontalOverflow(page), label).toEqual({ overflow: 0, culprits: [] });
      await fits("처음");
      // 세 자리 숫자가 칸 안에서 끊기거나 삐져나오지 않는다
      expect(await page.locator(".alpha-numbers > span").evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth || el.clientHeight > 72).length)).toBe(0);
      expect(await seriousA11yViolations(page)).toEqual([]);
      await pick(lab, `${"아주-긴-이름".repeat(12)}.png`, sampleBytes());
      await expect(lab.locator("canvas")).toHaveCount(2);
      await lab.getByRole("button", { name: CLEAN }).click();
      await expect(lab.locator("canvas")).toHaveCount(3);
      await page.getByRole("figure", { name: STAGE }).locator("summary").click();
      await fits("지운 뒤");
      expect(await seriousA11yViolations(page)).toEqual([]);
      for (const figure of [lab, page.getByRole("figure", { name: STAGE })]) expect(await figure.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
    });
  }
});

test.describe("글", () => {
  test("근거 링크와 한계가 있고 초안의 흔적은 없다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const text of ["한 사이트의 한 모음", "얼마나 퍼졌는지 모른다", "해 보지 않았어요", "44,357개", "99.9%", "확인하지 못했어요"]) await expect(prose).toContainText(text);
    for (const href of ["https://johnaugust.com/2026/web-images-quietly-leak-private-information", "https://www.w3.org/TR/png-3/#Privacy-considerations", "https://developers.google.com/speed/webp/docs/cwebp"]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
  });

  test("지식 그래프, 사이트맵, RSS에 나온다", async ({ page, request }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.draft).toBe(false);
    const doc = { kind: "post" as const, slug: SLUG, title: post.title, summary: "", href: POST, terms: post.tags };
    expect(topicsFor(doc).map(({ id }) => id)).toContain("security");
    expect(buildGraph([doc]).nodes.map(({ id }) => id)).toContain(`post:${SLUG}`);
    await page.goto("/graph");
    await expect(page.locator(`section[aria-labelledby=graph-index] a[href="${POST}"]`)).toHaveCount(1);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [SAMPLE_NOTE, ...SPOTS.flatMap(spotRow), "내 PNG에 숨은 배경 확인하고 지우기"]) expect(item).toContain(text);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("두 그림과 표로 뜻이 전해지고, 도구 자리에는 까닭과 다른 길이 있다", async ({ page }) => {
    await page.goto(POST);
    const stage = page.getByRole("figure", { name: STAGE });
    await expect(stage.locator(".alpha-bared")).toHaveCSS("opacity", "1");
    await stage.locator("summary").click();
    await expect(stage.locator("details tbody tr")).toHaveCount(3);
    const checker = page.getByRole("figure", { name: CHECKER });
    await expect(checker.locator("noscript p")).toBeVisible();
    expect(await checker.locator("noscript p").textContent()).toContain("아래에 적은 파이썬 코드로 확인할 수 있어요");
    for (const figure of [stage, checker]) for (const role of ["slider", "radio", "checkbox", "button"] as const) await expect(figure.getByRole(role)).toHaveCount(0);
  });
});

test("도판 코드는 이 글에서만 내려받고 하나에 10KB 를 넘지 않는다", async ({ page }) => {
  test.skip(!!process.env.E2E_DEV, "개발 서버는 묶음을 줄이지 않는다");
  const scriptsOf = async (path: string) => {
    const urls = new Set<string>();
    page.on("response", (res) => { if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) urls.add(res.url()); });
    await page.goto(path);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    page.removeAllListeners("response");
    return Promise.all([...urls].map((url) => page.request.get(url).then((res) => res.text())));
  };
  const other = (await scriptsOf("/blog/hello-world")).join("\n");
  const own = await scriptsOf(POST);
  for (const marker of ["짚은 세 곳의 값을 표로 보기", SAMPLE_BUTTON]) {
    expect(other).not.toContain(marker);
    const holders = own.filter((body) => body.includes(marker));
    expect(holders.length, marker).toBeGreaterThan(0);
    for (const body of holders) {
      test.info().annotations.push({ type: "gzip", description: `${marker}: ${gzipSync(body).length}바이트` });
      expect(gzipSync(body).length, marker).toBeLessThanOrEqual(10 * 1024);
    }
  }
});
