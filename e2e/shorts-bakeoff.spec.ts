/** 쇼츠 두 편 비교 글 — 소리 없는 반복 영상, 멈춤 단추, 시간 도판 */
import fs from "node:fs";
import path from "node:path";
import { clipScene } from "../src/lib/shorts-clips";
import { FILMS, minutes, totalMinutes } from "../src/lib/shorts-time";
import { expect, horizontalOverflow, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/cinetic-vs-hyperframes-shorts";
const DIR = path.resolve(__dirname, "../public/images/blog/cinetic-vs-hyperframes");
const MAX_BYTES = 1.5 * 1024 * 1024;

test.describe("반복 영상 파일", () => {
  const clips = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith(".mp4")) : [];

  test("네 개 모두 소리 트랙이 없고 1.5MB 이하이며 포스터가 있다", () => {
    expect(clips).toHaveLength(4);
    for (const clip of clips) {
      const bytes = fs.readFileSync(path.join(DIR, clip));
      expect(bytes.length, clip).toBeLessThanOrEqual(MAX_BYTES);
      expect(bytes.includes("vide"), `${clip} 그림 트랙`).toBe(true);
      expect(bytes.includes("soun"), `${clip} 소리 트랙`).toBe(false);
      expect(fs.existsSync(path.join(DIR, clip.replace(".mp4", ".webp"))), `${clip} 포스터`).toBe(true);
    }
  });
});

test("없는 장면 이름이면 쓸 수 있는 이름을 알려 준다", () => {
  expect(clipScene("color").clips).toHaveLength(2);
  expect(() => clipScene("colour")).toThrow(/colour.*color, code/);
  expect(() => clipScene("toString")).toThrow(/toString/);
});

test.describe("시간 계산", () => {
  const [cinetic, hyperframes] = FILMS;

  test("기록에 적힌 합계와 맞는다", () => {
    expect(Math.round(totalMinutes(cinetic, true))).toBe(72);
    expect(Math.round(minutes(cinetic, "render", false))).toBe(42);
    expect(Math.round(totalMinutes(hyperframes, false))).toBe(54);
    expect(Math.round(totalMinutes(hyperframes, true))).toBe(73);
  });

  test("완성 뒤 수정은 요청이 있었던 편에만 더한다", () => {
    expect(totalMinutes(cinetic, true)).toBe(totalMinutes(cinetic, false));
    expect(minutes(hyperframes, "render", true)).toBeGreaterThan(minutes(hyperframes, "render", false));
    expect(minutes(hyperframes, "code", true)).toBe(minutes(hyperframes, "code", false));
  });
});

test.describe("글 화면", () => {
  const playing = (videos: HTMLVideoElement[]) => videos.filter((v) => !v.paused).length;

  test("영상은 보일 때 재생되고 단추로 멈춘 뒤에는 저절로 다시 돌지 않는다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const pair = page.getByRole("figure", { name: "낱말 하나로 색이 바뀌는 장면" });
    const videos = pair.locator("video");
    await expect(videos).toHaveCount(2);
    await pair.scrollIntoViewIfNeeded();
    await expect.poll(() => videos.evaluateAll(playing)).toBe(2);
    await pair.getByRole("button", { name: "멈춤" }).click();
    await expect.poll(() => videos.evaluateAll(playing)).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await pair.scrollIntoViewIfNeeded();
    await expect(pair.getByRole("button", { name: "재생" })).toBeVisible();
    expect(await videos.evaluateAll(playing)).toBe(0);
    diag.assertClean("반복 영상");
  });

  test("화면을 벗어나면 멈추고, 돌아오면 다시 재생한다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const pair = page.getByRole("figure", { name: "낱말 하나로 색이 바뀌는 장면" });
    const videos = pair.locator("video");
    await pair.scrollIntoViewIfNeeded();
    await expect.poll(() => videos.evaluateAll(playing)).toBe(2);
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    await expect.poll(() => videos.evaluateAll(playing)).toBe(0);
    await pair.scrollIntoViewIfNeeded();
    await expect.poll(() => videos.evaluateAll(playing)).toBe(2);
  });

  test("영상 하나를 못 불러와도 단추가 남은 영상의 상태를 따른다", async ({ page }) => {
    await page.route("**/cinetic-color.mp4", (route) => route.abort());
    await page.goto(POST);
    await waitForHydration(page);
    const pair = page.getByRole("figure", { name: "낱말 하나로 색이 바뀌는 장면" });
    await pair.scrollIntoViewIfNeeded();
    await expect.poll(() => pair.locator("video").evaluateAll(playing)).toBe(1);
    await pair.getByRole("button", { name: "멈춤" }).click();
    await expect(pair.getByRole("button", { name: "재생" })).toBeVisible();
  });

  test("영상을 모두 못 불러오면 단추는 재생으로 남는다", async ({ page }) => {
    await page.route("**/*-color.mp4", (route) => route.abort());
    await page.goto(POST);
    await waitForHydration(page);
    const pair = page.getByRole("figure", { name: "낱말 하나로 색이 바뀌는 장면" });
    const button = pair.getByRole("button", { name: "재생: 낱말 하나로 색이 바뀌는 장면" });
    await button.click();
    await expect.poll(() => pair.locator("video").evaluateAll((vs: HTMLVideoElement[]) => vs.every((v) => v.error && v.paused))).toBe(true);
    await expect(button).toBeVisible();
  });

  test("움직임 줄이기를 켜면 저절로 재생하지 않고, 단추로는 볼 수 있다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const pair = page.getByRole("figure", { name: "낱말 하나로 색이 바뀌는 장면" });
    const videos = pair.locator("video");
    await pair.scrollIntoViewIfNeeded();
    // 화면에 들어온 것을 알아챌 시간을 준 뒤에도 멈춰 있어야 한다
    await page.waitForTimeout(800);
    expect(await videos.evaluateAll(playing)).toBe(0);
    await pair.getByRole("button", { name: "재생" }).click();
    await expect.poll(() => videos.evaluateAll(playing)).toBe(2);
  });

  test("시간 도판은 완성 뒤 수정을 넣으면 HyperFrames 쪽만 늘어난다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const figure = page.getByRole("figure", { name: "두 편을 만드는 데 걸린 시간" });
    const total = figure.getByRole("row", { name: /합계/ });
    await expect(total).toContainText("72분");
    await expect(total).toContainText("54분");
    await figure.getByText("나중에 고친 시간까지").click();
    await expect(total).toContainText("72분");
    await expect(total).toContainText("73분");
  });
});

test("폭 320px에서 페이지와 시간 표가 넘치지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(POST);
  const figure = page.getByRole("figure", { name: "두 편을 만드는 데 걸린 시간" });
  expect(await figure.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  const { overflow, culprits } = await horizontalOverflow(page);
  expect(overflow, culprits.join(", ")).toBeLessThanOrEqual(0);
});
