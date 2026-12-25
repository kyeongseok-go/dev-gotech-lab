/** 글꼴 해설 글: 직접 써 보는 입력칸(FontEditor)과 규칙 표를 지나는 글자(GlyphStage) */
import fs from "node:fs";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { FONT_FILE, FONT_LICENSE, SAMPLES, stepsOf, WORDS } from "../src/lib/font-rules";
import { OUTLINES } from "../src/lib/font-outlines";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/font-that-reads-sentences-explained";
const EDITOR = "상투어를 알아보는 글꼴로 직접 써 보기";
const STAGE = "글자가 규칙 표를 지나 물드는 과정";
/** 이보다 많으면 물든 것으로 본다. 물들지 않은 글에서는 0이어야 한다 */
const TINTED = 40;
const PAIRS = 1;

const editorOf = (page: Page) => page.getByRole("figure", { name: EDITOR });
const draftOf = (page: Page) => editorOf(page).getByRole("textbox", { name: "직접 써 보기" });

/** 도판을 화면으로 데려와 글꼴이 실제로 올 때까지 기다린다 */
async function openEditor(page: Page): Promise<Locator> {
  await page.goto(POST);
  await waitForHydration(page);
  await draftOf(page).scrollIntoViewIfNeeded();
  await expect(editorOf(page)).toHaveAttribute("data-font", "ready");
  return draftOf(page);
}

/** 화면에 찍힌 붉은 점의 수. 글꼴이 정말 색을 입혔는지는 화면으로만 알 수 있다 */
async function redPixels(page: Page, target: Locator): Promise<number> {
  await target.evaluate((el) => (el as HTMLElement).blur());
  const shot = await target.screenshot({ caret: "hide", animations: "disabled" });
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
    if (!context) throw new Error("캔버스를 열지 못했습니다");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let count = 0;
    for (let k = 0; k < data.length; k += 4) if (data[k] > data[k + 1] + 60 && data[k] > data[k + 2] + 60) count++;
    return count;
  }, `data:image/png;base64,${shot.toString("base64")}`);
}

test.describe("규칙을 따라가는 계산", () => {
  const titles = (id: string) => stepsOf(WORDS.find((word) => word.id === id)!).map(({ view }) => view);

  test("앞뒤가 한글이 아니면 끝까지 가고, 한글이 붙어 있으면 그 자리에서 그만둔다", () => {
    expect(titles("pass")).toEqual(["code", "outline", "before", "after", "swap", "color"]);
    expect(titles("after")).toEqual(["code", "outline", "before", "after", "plain"]);
    expect(titles("before")).toEqual(["code", "outline", "before", "plain"]);
  });

  test("그만두는 단계는 막은 글자를 말한다", () => {
    const stopOf = (id: string) => stepsOf(WORDS.find((word) => word.id === id)!).find(({ isStop }) => isStop);
    expect(stopOf("pass")).toBeUndefined();
    expect(stopOf("after")?.body).toContain("‘데’");
    expect(stopOf("before")?.body).toContain("‘양’");
  });

  test("도판에 나오는 글자는 모두 윤곽이 있다", () => {
    for (const { text } of WORDS) for (const char of text) expect(OUTLINES[char]?.width, char).toBeGreaterThan(0);
  });

  test("글꼴과 라이선스 전문이 나란히 있다", () => {
    const file = (url: string) => fs.readFileSync(path.join(__dirname, "../public", url));
    expect(file(FONT_FILE).length).toBe(153_448);
    expect(path.dirname(FONT_FILE)).toBe(path.dirname(FONT_LICENSE));
    const license = file(FONT_LICENSE).toString("utf8");
    expect(license).toContain("The Gowun Dodum Project Authors");
    expect(license).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });
});

test.describe("직접 써 보는 도판", () => {
  test("글꼴은 도판이 가까이 왔을 때 받고, 다른 글에서는 받지 않는다", async ({ page, diag }) => {
    const fonts: string[] = [];
    page.on("request", (req) => { if (req.url().includes("SangtuMark")) fonts.push(req.url()); });
    await page.goto("/blog/hello-world");
    await page.waitForLoadState("networkidle");
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto(POST);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    expect(fonts).toEqual([]);
    await draftOf(page).scrollIntoViewIfNeeded();
    await expect(editorOf(page)).toHaveAttribute("data-font", "ready");
    expect(fonts).toHaveLength(1);
    diag.assertClean("글꼴 도판");
  });

  test("한 글자씩 치면 낱말이 완성되는 순간 물들고, 글자가 더 붙으면 풀린다", async ({ page }) => {
    const draft = await openEditor(page);
    await draft.fill("");
    const seen: boolean[] = [];
    for (const char of "다양한데") {
      await draft.press("End");
      await page.keyboard.insertText(char);
      seen.push((await redPixels(page, draft)) > TINTED);
      await draft.focus();
    }
    expect(seen).toEqual([false, false, true, false]);
    await draft.press("Backspace");
    expect(await redPixels(page, draft)).toBeGreaterThan(TINTED);
    await draft.fill("고양이처럼 놀이를 통해 배워요");
    expect(await redPixels(page, draft)).toBe(0);
  });

  test("보기 셋은 설명대로 물든다", async ({ page }) => {
    const draft = await openEditor(page);
    for (const { name, text, isNarrow } of SAMPLES) {
      await editorOf(page).getByRole("button", { name }).press("Enter");
      await expect(draft).toHaveValue(text);
      await expect(editorOf(page).getByRole("checkbox", { name: "상자 좁히기" })).toBeChecked({ checked: isNarrow });
      expect(await redPixels(page, draft), name).toBeGreaterThan(TINTED);
    }
    // "사용자 또한"은 한 줄이면 물들지 않고, 상자가 좁아 줄이 바뀌면 잘못 물든다
    await draft.fill("사용자 또한 많아요");
    expect(await redPixels(page, draft)).toBeGreaterThan(TINTED);
    await editorOf(page).getByRole("checkbox", { name: "상자 좁히기" }).press("Space");
    expect(await redPixels(page, draft)).toBe(0);
  });

  test("좁은 화면에서도 보기의 줄이 갈라지지 않는다", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    const draft = await openEditor(page);
    const lines = SAMPLES.filter(({ isNarrow }) => !isNarrow).flatMap(({ text }) => text.split("\n"));
    const tooLong = await draft.evaluate((el, lines) => {
      const style = getComputedStyle(el);
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("캔버스를 열지 못했습니다");
      context.font = `${style.fontSize} "Sangtu Mark"`;
      return lines.filter((line) => context.measureText(line).width > room);
    }, lines);
    expect(tooLong).toEqual([]);
  });

  test("보기를 고친 뒤에는 보기 설명을 내린다", async ({ page }) => {
    const draft = await openEditor(page);
    const status = editorOf(page).getByRole("status");
    await editorOf(page).getByRole("button", { name: SAMPLES[PAIRS].name }).click();
    await expect(status).toContainText(SAMPLES[PAIRS].note);
    // 고른 단추는 마우스가 올라가 있어도 글자가 배경과 구별된다
    const picked = editorOf(page).getByRole("button", { name: SAMPLES[PAIRS].name });
    await expect.poll(() => picked.evaluate((el) => getComputedStyle(el).backgroundColor === getComputedStyle(document.querySelector(".sangtu-type")!).color)).toBe(true);
    await draft.press("End");
    await page.keyboard.insertText("새 글");
    await expect(status).not.toContainText(SAMPLES[PAIRS].note);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`표시를 끄면 붉은 점이 사라진다 (${theme})`, async ({ page }) => {
      await presetTheme(page, theme);
      const draft = await openEditor(page);
      const shown = editorOf(page).getByRole("checkbox", { name: "표시 켜기" });
      expect(await redPixels(page, draft)).toBeGreaterThan(TINTED);
      await shown.press("Space");
      expect(await redPixels(page, draft)).toBe(0);
      await shown.press("Space");
      expect(await redPixels(page, draft)).toBeGreaterThan(TINTED);
    });
  }

  test("글꼴을 받지 못하면 그렇다고 알리고 글은 그대로 쓸 수 있다", async ({ page }) => {
    await page.route("**/SangtuMark.woff2", (route) => route.abort());
    await page.goto(POST);
    await waitForHydration(page);
    const draft = draftOf(page);
    await draft.scrollIntoViewIfNeeded();
    await expect(editorOf(page)).toHaveAttribute("data-font", "failed");
    await expect(editorOf(page).getByRole("status")).toContainText("글꼴을 받지 못해서");
    await expect(editorOf(page).getByRole("status")).toContainText(SAMPLES[0].note);
    await draft.fill("다양한 색");
    await expect(draft).toHaveValue("다양한 색");
  });
});

test.describe("규칙 표를 지나는 도판", () => {
  test("키보드로 낱말마다 끝까지 넘기고, 막히면 까닭을 말한다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const stage = page.getByRole("figure", { name: STAGE });
    const now = stage.getByTestId("glyph-now");
    const next = stage.getByRole("button", { name: "다음 단계" });
    for (const word of WORDS) {
      await stage.getByRole("radio", { name: word.text }).focus();
      await page.keyboard.press("Space");
      const steps = stepsOf(word);
      for (const [i, { title, body }] of steps.entries()) {
        await expect(now).toContainText(title);
        await expect(now).toContainText(body);
        if (i < steps.length - 1) await next.press("Enter");
      }
      await expect(next).toHaveAttribute("aria-disabled", "true");
      await next.press("Enter");
      await expect(now).toContainText(steps.at(-1)!.title);
    }
    await stage.getByRole("button", { name: "이전 단계" }).press("Enter");
    await expect(now).toContainText("그만둬요");
    diag.assertClean("규칙 도판");
  });

  test("움직임을 줄이면 단계가 바뀌어도 움직이지 않는다", async ({ page }) => {
    const moving = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.getByRole("figure", { name: STAGE }).evaluate(async (el) => {
        const next = el.querySelector<HTMLButtonElement>('button[aria-label="다음 단계"]');
        for (let i = 0; i < 4; i++) {
          next?.click();
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        }
        return el.querySelector("[data-view]")?.getAnimations({ subtree: true }).length ?? -1;
      });
    };
    expect(await moving("no-preference")).toBeGreaterThan(0);
    expect(await moving("reduce")).toBe(0);
  });
});

test("본문에 한계와 확인하지 못한 것, 글꼴 출처가 남아 있다", async ({ page }) => {
  await page.goto(POST);
  const body = page.locator(".lab-prose");
  for (const phrase of ["104가지 맞음", "확인 못 함", "줄이 바뀌면 잊어버려요", "AI가 쓴 글이라고 할 수는 없어요", "고운돋움"]) await expect(body).toContainText(phrase);
  await expect(body).not.toContainText("**");
  await expect(body.getByRole("link", { name: /라이선스 전문/ })).toHaveAttribute("href", FONT_LICENSE);
  expect((await page.request.get(FONT_LICENSE)).status()).toBe(200);
});

for (const theme of ["light", "dark"] as const) {
  for (const width of [320, 390, 768, 1440]) {
    test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
      await presetTheme(page, theme);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await openEditor(page);
      expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
      expect(await seriousA11yViolations(page)).toEqual([]);
      const stage = page.getByRole("figure", { name: STAGE });
      for (let i = 0; i < 5; i++) await stage.getByRole("button", { name: "다음 단계" }).click();
      await editorOf(page).getByRole("button", { name: SAMPLES[2].name }).click();
      expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
      expect(await seriousA11yViolations(page)).toEqual([]);
    });
  }
}

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("입력칸은 글꼴만으로 물들고, 규칙은 글로 모두 읽힌다", async ({ page }) => {
    await page.goto(POST);
    const draft = draftOf(page);
    await expect(draft).toHaveValue(SAMPLES[0].text);
    await expect(editorOf(page).getByRole("button")).toHaveCount(0);
    expect(await draft.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Sangtu Mark");
    const lists = page.getByRole("figure", { name: STAGE }).locator("noscript ol");
    await expect(lists).toHaveCount(WORDS.length);
    for (const [i, word] of WORDS.entries()) await expect(lists.nth(i).locator("li")).toHaveCount(stepsOf(word).length);
    await expect(lists.last()).toBeVisible();
    // 낱말마다 마지막 모습이 그림으로도 보인다
    await expect(page.getByRole("figure", { name: STAGE }).locator("[data-view]:visible")).toHaveCount(WORDS.length);
  });
});

test("도판 코드는 이 글에서만 내려받고 하나에 10KB 를 넘지 않는다", async ({ page }) => {
  const scriptsOf = async (url: string) => {
    const urls = new Set<string>();
    page.on("response", (res) => { if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) urls.add(res.url()); });
    await page.goto(url);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    page.removeAllListeners("response");
    return Promise.all([...urls].map((script) => page.request.get(script).then((res) => res.text())));
  };
  const { gzipSync } = await import("node:zlib");
  const other = (await scriptsOf("/blog/hello-world")).join("\n");
  const own = await scriptsOf(POST);
  for (const marker of ["상자 좁히기", "물든 모양으로 바꿔요"]) {
    expect(other).not.toContain(marker);
    const holders = own.filter((body) => body.includes(marker));
    expect(holders.length, marker).toBeGreaterThan(0);
    for (const body of holders) {
      const bytes = gzipSync(body).length;
      test.info().annotations.push({ type: "도판 코드 크기", description: `${marker}: ${bytes}바이트(gzip)` });
      expect(bytes, marker).toBeLessThanOrEqual(10 * 1024);
    }
  }
});
