/** Opus 5.6과 3D 해설 글: 양 끝은 멀쩡한데 중간에서 뚫리는 도판 */
import { gzipSync } from "node:zlib";
import { buildGraph, topicsFor } from "../src/lib/graph/build-graph";
import { captures, degrees, describeCaptures, describePose, MIDDLE_FRAME_ALT, piercedPlates, piercedSpan, poseAt, RANGE, TABLE_SPOTS, tableCell } from "../src/lib/middle-frame";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "opus-5-6-3d-builds-explained";
const POST = `/blog/${SLUG}`;
const FIGURE = "옆에서 본 노트북에서 화면이 뒤집히며 다른 판을 뚫는 자리 찾기";

/** 파이썬 모형 flip_model.py(처음 판)와 room_model.py(먼저 벌리기)의 출력 */
const MODEL_OUTPUT = {
  first: `
  0.27 각도   0.0도 위 0.01 아래 0.02 뚫음: 없음
  0.30 각도   0.0도 위 0.02 아래 0.04 뚫음: 없음
  0.32 각도   0.3도 위 0.07 아래 0.10 뚫음: 없음
  0.34 각도   8.8도 위 0.18 아래 0.24 뚫음: 덮개
  0.36 각도  41.0도 위 0.37 아래 0.48 뚫음: 덮개, 키보드판
  0.38 각도 109.2도 위 0.52 아래 0.67 뚫음: 덮개, 키보드판
  0.40 각도 159.0도 위 0.59 아래 0.76 뚫음: 없음
  0.42 각도 177.4도 위 0.62 아래 0.80 뚫음: 없음
  0.44 각도 180.0도 위 0.62 아래 0.80 뚫음: 없음`,
  room: `
  0.27 각도   0.0도 위 0.01 아래 0.02 뚫음: 없음
  0.30 각도   0.0도 위 0.02 아래 0.04 뚫음: 없음
  0.32 각도   0.3도 위 0.07 아래 0.10 뚫음: 없음
  0.34 각도   8.8도 위 0.20 아래 0.24 뚫음: 없음
  0.36 각도  41.0도 위 0.75 아래 0.75 뚫음: 없음
  0.38 각도 109.2도 위 1.06 아래 1.06 뚫음: 없음
  0.40 각도 159.0도 위 0.59 아래 0.76 뚫음: 없음
  0.42 각도 177.4도 위 0.62 아래 0.80 뚫음: 없음
  0.44 각도 180.0도 위 0.62 아래 0.80 뚫음: 없음`,
} as const;

test.describe("중간 자리 도판의 계산", () => {
  test("두 방식의 각도와 간격, 뚫은 판이 파이썬 모형의 출력과 같다", () => {
    for (const plan of ["first", "room"] as const) {
      for (const line of MODEL_OUTPUT[plan].trim().split("\n")) {
        const [, at, angle, up, down, plates] = line.match(/([\d.]+) 각도\s+([\d.]+)도 위 ([\d.]+) 아래 ([\d.]+) 뚫음: (.+)/)!;
        const pose = poseAt(Math.round(Number(at) * 100), plan);
        expect(degrees(pose.angle), line).toBe(angle);
        // 모형은 소수 둘째 자리까지 적는다. 반올림 방식의 차이만 허용한다
        expect(Math.abs(pose.up - Number(up)), line).toBeLessThanOrEqual(0.00501);
        expect(Math.abs(pose.down - Number(down)), line).toBeLessThanOrEqual(0.00501);
        expect(piercedPlates(pose).join(", ") || "없음", line).toBe(plates);
      }
    }
  });

  test("처음 판은 34.0~39.4%에서 뚫고, 먼저 벌리면 뚫는 구간이 없다", () => {
    expect(piercedSpan("first")).toEqual({ from: 34, to: 39.4 });
    expect(piercedSpan("room")).toBeNull();
  });

  test("10%마다 찍으면 놓치고 5%마다 찍으면 35%에서 걸린다", () => {
    expect(captures("first", 10)).toMatchObject({ caught: [] });
    expect(captures("first", 10).spots).toHaveLength(11);
    expect(captures("first", 5).spots).toHaveLength(21);
    expect(captures("first", 5).caught).toEqual([35]);
    expect(describeCaptures("first", 5)).toBe("21장 중 1장, 35%에서 걸려요.");
    expect(describeCaptures("room", 5)).toContain("걸릴 것도 없어요");
  });
});

test.describe("중간 자리 도판", () => {
  test("키보드로 되돌리면 뚫는 자리가 나오고, 먼저 벌리면 사라진다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: FIGURE });
    const slider = lab.getByRole("slider", { name: "스크롤 위치" });
    const status = lab.getByRole("status").first();
    await expect(slider).toHaveValue(String(RANGE.to));
    await expect(status).toHaveText(describePose(RANGE.to, "first"));
    await slider.focus();
    const seen = new Set<string>();
    for (let scroll = RANGE.to; scroll >= RANGE.from; scroll -= 2) {
      await expect(slider).toHaveValue(String(scroll));
      await expect(status).toHaveText(describePose(scroll, "first"));
      const plates = piercedPlates(poseAt(scroll, "first"));
      await expect(lab.getByTestId("pierce-mark")).toHaveCount(plates.length);
      await expect(slider).toHaveAttribute("aria-valuetext", new RegExp(`스크롤 ${scroll}%, ${plates.length > 0 ? "뚫음" : "뚫은 곳 없음"}`));
      seen.add(describePose(scroll, "first"));
      await page.keyboard.press("PageDown");
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
    await slider.fill("36");
    await expect(lab.getByTestId("pierce-mark")).toHaveCount(2);
    await lab.getByRole("radio", { name: "먼저 벌리기" }).focus();
    await page.keyboard.press("Space");
    await expect(lab.getByTestId("pierce-mark")).toHaveCount(0);
    await expect(status).toHaveText(describePose(36, "room"));
    diag.assertClean("중간 자리 도판");
  });

  test("찍는 간격을 좁히면 걸린 자리가 표시된다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: FIGURE });
    await expect(lab.getByText(describeCaptures("first", 10))).toBeVisible();
    await expect(lab.locator(".shot-tick")).toHaveCount(11);
    await expect(lab.locator(".shot-tick[data-caught]")).toHaveCount(0);
    await lab.getByRole("radio", { name: "5%마다" }).check({ force: true });
    await expect(lab.getByText(describeCaptures("first", 5))).toBeVisible();
    await expect(lab.locator(".shot-tick")).toHaveCount(21);
    await expect(lab.locator(".shot-tick[data-caught]")).toHaveCount(1);
    await lab.getByRole("radio", { name: "먼저 벌리기" }).check({ force: true });
    await expect(lab.locator(".shot-tick[data-caught]")).toHaveCount(0);
  });

  test("방식을 바꿀 때만 움직이고, 움직임을 줄이면 바로 바뀐다", async ({ page }) => {
    const moving = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: FIGURE });
      await lab.getByRole("slider").fill("37");
      return lab.evaluate(async (el) => {
        el.querySelector<HTMLInputElement>('input[value="room"]')?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return el.querySelector("svg")!.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length;
      });
    };
    expect(await moving("no-preference")).toBeGreaterThan(0);
    expect(await moving("reduce")).toBe(0);
  });

  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        const lab = page.getByRole("figure", { name: FIGURE });
        await lab.getByText("값을 표로 보기").click();
        const top = () => lab.locator("details").evaluate((el) => Math.round(el.getBoundingClientRect().top - el.closest("figure")!.getBoundingClientRect().top));
        const tops = new Set<number>();
        for (const [plan, scroll] of [["처음 판", 44], ["처음 판", 36], ["먼저 벌리기", 37]] as const) {
          await lab.getByRole("radio", { name: plan }).check({ force: true });
          await lab.getByRole("slider").fill(String(scroll));
          expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
          expect(await seriousA11yViolations(page)).toEqual([]);
          tops.add(await top());
        }
        expect([...tops], "상태를 바꿔도 아래 글이 밀리지 않는다").toHaveLength(1);
      });
    }
  }
});

test.describe("글", () => {
  test("고치기 전과 후의 캡처, 밝힘과 한계가 있고 초안의 흔적은 없다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const text of ["이 글의 초안은 Claude가 썼고", "그 뒤 이렇게 고쳤어요", "3D Builds를 써 보지 않았어요"]) await expect(prose).toContainText(text);
    for (const name of ["flip-before", "flip-after"]) {
      const image = prose.locator(`img[src$="/opus-3d/${name}.webp"]`);
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty("complete", true);
      expect(await image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(1000);
      expect((await image.getAttribute("alt"))?.length ?? 0).toBeGreaterThan(20);
    }
    expect(await page.content()).not.toMatch(/글쓴이 확인 필요|도판 자리/);
    await expect(prose).not.toContainText("**");
  });

  test("앞선 글과 서로 잇고, 관련 글과 지식 그래프, 사이트맵, RSS에 나온다", async ({ page, request }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.links).toContain("cinetic-vs-hyperframes-shorts");
    expect(blogs.find(({ slug }) => slug === "cinetic-vs-hyperframes-shorts")?.links).toContain(SLUG);
    const doc = { kind: "post" as const, slug: SLUG, title: post.title, summary: "", href: POST, terms: post.tags };
    expect(topicsFor(doc).map(({ id }) => id)).toEqual(expect.arrayContaining(["claude", "ui"]));
    expect(buildGraph([doc]).nodes.map(({ id }) => id)).toContain(`post:${SLUG}`);
    await page.goto(POST);
    await expect(page.getByRole("region", { name: "이 글을 언급한 글" }).locator('a[href="/blog/cinetic-vs-hyperframes-shorts"]')).toHaveCount(1);
    expect(await page.locator('section[aria-labelledby="related-title"] a').count()).toBeGreaterThan(0);
    await page.goto("/graph");
    // 주제 두 곳(Claude, UI)에 한 번씩 놓인다
    await expect(page.locator(`section[aria-labelledby=graph-index] a[href="${POST}"]`)).toHaveCount(2);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain(MIDDLE_FRAME_ALT);
    for (const scroll of TABLE_SPOTS) expect(item).toContain(tableCell(scroll, "first"));
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림과 펼친 표로 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: FIGURE });
    await expect(lab.locator("svg").first()).toBeVisible();
    await expect(lab.getByRole("slider")).toHaveCount(0);
    await expect(lab.getByRole("radio")).toHaveCount(0);
    const rows = lab.locator("noscript tbody tr");
    await expect(rows).toHaveCount(TABLE_SPOTS.length);
    await expect(rows.nth(4)).toBeVisible();
    await expect(rows.nth(4)).toContainText("덮개, 키보드판 (41.0도)");
  });
});

test("도판 코드는 이 글에서만 내려받고 10KB 를 넘지 않는다", async ({ page }) => {
  const scriptsOf = async (path: string) => {
    const urls = new Set<string>();
    page.on("response", (res) => { if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) urls.add(res.url()); });
    await page.goto(path);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    page.removeAllListeners("response");
    return Promise.all([...urls].map((url) => page.request.get(url).then((res) => res.text())));
  };
  const marker = "끝에서 처음으로 천천히 되돌려 보세요";
  expect((await scriptsOf("/blog/hello-world")).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
