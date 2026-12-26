/**
 * 홈 첫 장면의 3D. 그래픽 장치를 쓰는 창이 따로 필요해 파일을 나눴다(launchOptions 는 파일 단위로만 정할 수 있다).
 */
import type { Page } from "@playwright/test";
import { loadMap } from "../src/lib/ai-map/load";
import { LAYER_COUNT, LAYER_NAMES, layerStop } from "../src/lib/laptop-timeline";
import { expect, gotoReady, test } from "./support/fixtures";

const TRACK = ".lap";
/** 맥의 화면 없는 창은 이 인자가 있어야 그래픽 장치를 쓴다 */
const GPU_ARGS = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu"] : [];

test.use({ viewport: { width: 1440, height: 900 }, launchOptions: { args: GPU_ARGS } });

/** 3D 를 쓸 수 있는 창인지. 그래픽 장치가 없는 곳에서는 정지 그림으로 바뀌는 것이 맞다 */
const hasGpu = (page: Page) => page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return Boolean(gl && info) && !/swiftshader|llvmpipe/i.test(String(gl!.getParameter(info!.UNMASKED_RENDERER_WEBGL)));
});
const scrollToBeat = (page: Page, t: number) =>
  page.evaluate(([selector, at]) => {
    const el = document.querySelector<HTMLElement>(selector as string)!;
    window.scrollTo({ top: el.offsetTop + (el.offsetHeight - window.innerHeight) * (at as number), behavior: "instant" });
  }, [TRACK, t] as const);

test.describe("첫 장면 (3D)", () => {
  test.beforeEach(async ({ page }) => {
    await gotoReady(page, "/");
    test.skip(!(await hasGpu(page)), "이 컴퓨터에는 3D 를 그릴 그래픽 장치가 없다");
  });

  test("손대기 전에는 3D 를 받지 않고 같은 구도의 그림을 보여 주며, 움직이면 받아서 바꾼다", async ({ page, diag }) => {
    await expect(page.locator(".lap-poster")).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.locator(`${TRACK}[data-live]`)).toHaveCount(0);
    await page.mouse.wheel(0, 200);
    await expect(page.locator(`${TRACK}[data-live]`)).toBeAttached();
    diag.assertClean();
  });

  test("층마다 설명이 나오고, 누르면 내용이 바뀐다", async ({ page, diag }) => {
    for (let i = 0; i < LAYER_COUNT; i++) {
      await scrollToBeat(page, layerStop(i));
      await expect(page.locator(`#lap-${i}`)).toBeVisible();
      await expect(page.locator('.lap-rail [aria-current="true"]')).toHaveText(LAYER_NAMES[i]);
      expect(await page.locator(".lap-panel:visible").count()).toBe(1);
    }
    await scrollToBeat(page, layerStop(1));
    const map = loadMap();
    const coding = map.fields.find((f) => f.id === "coding")!;
    await page.locator("#lap-1").getByRole("button", { name: "코딩" }).click();
    await expect(page.locator("#lap-1").getByRole("link")).toHaveText(`코딩 도구 ${coding.tools.length}개 모두 견주기`);
    diag.assertClean();
  });

  test("키보드로 층을 고르면 그 층으로 가서 설명에 초점이 놓이고, 건너뛰면 아래 내용으로 간다", async ({ page }) => {
    await page.locator(".lap-rail").getByRole("link", { name: "배터리" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#lap-3")).toBeVisible();
    await expect(page.locator("#lap-3 h2")).toBeFocused();
    await page.locator(".lap-rail").getByRole("link", { name: /건너뛰기/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#after-laptop")).toBeInViewport();
  });

  test("화면 밖으로 나가면 그리기를 멈춘다", async ({ page }) => {
    await page.mouse.wheel(0, 300);
    await expect(page.locator(`${TRACK}[data-live]`)).toBeAttached();
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await page.waitForTimeout(800);
    const frames = () => page.locator(".lap-canvas").evaluate((el) => (el as HTMLCanvasElement).dataset.frames);
    const before = await frames();
    await page.waitForTimeout(600);
    expect(await frames()).toBe(before);
  });

  test("머리말의 로고는 어느 장면에서나 원본 그대로다", async ({ page }) => {
    for (const t of [0, 0.3, layerStop(1), layerStop(3), 1]) {
      await scrollToBeat(page, t);
      await page.waitForTimeout(150);
      const logos = await page.locator("header .brand-logo").evaluateAll((els) => els.map((el) => getComputedStyle(el).filter));
      expect(new Set(logos)).toEqual(new Set(["none"]));
    }
  });

  test("3D 묶음을 받지 못하면 정지 그림으로 바꿔 모든 층을 보여 준다", async ({ page }) => {
    await page.route("**/_next/static/chunks/**", async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      return body.includes("WebGLRenderer") ? route.abort() : route.fulfill({ response, body });
    });
    await gotoReady(page, "/");
    await page.mouse.wheel(0, 200);
    await expect(page.locator(`${TRACK}[data-still]`)).toBeAttached();
    for (let i = 0; i < LAYER_COUNT; i++) await expect(page.locator(`#lap-${i}`)).toBeVisible();
  });
});
