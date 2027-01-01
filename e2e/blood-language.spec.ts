/** Blood 언어 글: 고친 곳에 따라 다시 도는 시험 보기 */
import { EDITS, outcomeRows, OUTCOME_NAMES, rerunCount, SHOP_NOTE, SHOP_TESTS } from "../src/lib/blood-tests";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "blood-language-explained";
const POST = `/blog/${SLUG}`;
const LAB = "고친 곳에 따라 다시 도는 시험 보기";
/** 직접 쓴 글처럼 읽혀야 한다 */
const BANNED = ["결론부터", "한 줄 요약", "제 판단", "—"];

test.describe("자료", () => {
  test("직접 돌린 기록의 횟수와 같다", () => {
    // `blood test`가 알려 준 executed 값
    expect(Object.fromEntries(EDITS.map((edit) => [edit.id, rerunCount(edit)]))).toEqual({ none: 0, comment: 0, greeting: 1, wrong: 2, rename: 2 });
    for (const edit of EDITS) expect(edit.outcomes.includes("failed"), edit.name).toBe(edit.id === "wrong");
  });
});

test.describe("글", () => {
  const post = blogs.find(({ slug }) => slug === SLUG)!;

  test("찾는 말이 있고, 아직 믿고 맡길 수 없다는 것과 확인 못 한 것을 밝힌다", async ({ page }) => {
    expect(post.draft).toBe(false);
    expect(post.title).toContain("Blood");
    expect(post.tldr).toHaveLength(3);
    const text = [post.title, post.description, ...(post.tldr ?? []), post.body].join("\n");
    for (const phrase of BANNED) expect(text, phrase).not.toContain(phrase);
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    await expect(prose).toContainText("위험한 프로그램을 아직 일부 통과시킨다");
    await expect(prose).toContainText("직접 확인하지 못했어요");
    expect(await prose.innerText()).not.toContain("**");
  });

  test("공식 저장소와 보안 문서, 속도 기록, 따로 잰 글에 링크가 있다", async ({ page }) => {
    await page.goto(POST);
    for (const part of ["https://github.com/anomalyco/blood/blob/", "/.github/SECURITY.md", "https://github.com/anomalyco/blood-benchmarks/", "https://blood-lang.org", "https://news.sulat.com/2026/12/23/blood-compiler/"]) {
      expect(await page.locator(`.lab-prose a[href*="${part}"]`).count(), part).toBeGreaterThan(0);
    }
  });

  test("사이트맵과 RSS에 나오고, 리더에는 도판 대신 글을 준다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [SHOP_NOTE, ...EDITS.flatMap((edit) => [edit.told, ...outcomeRows(edit)])]) expect(item, text).toContain(text);
  });
});

test.describe("도판", () => {
  test("고친 곳마다 시험 세 개의 결과가 기록대로 나온다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const live = lab.locator("[aria-live]");
    for (const edit of EDITS) {
      await lab.locator("label").filter({ hasText: edit.name }).click();
      await expect(live).toContainText(edit.told);
      for (const [index, name] of SHOP_TESTS.entries()) {
        await expect(live.getByRole("listitem").filter({ hasText: name })).toContainText(OUTCOME_NAMES[edit.outcomes[index]]);
      }
    }
    diag.assertClean("다시 도는 시험");
  });

  test("키보드로 바꿀 수 있다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.getByRole("radio", { name: EDITS[0].name }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: EDITS[1].name })).toBeChecked();
    await expect(lab.locator("[aria-live]")).toContainText(EDITS[1].told);
  });
});

test.describe("화면", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 넘치지 않고, 골라도 아래 글이 밀리지 않으며, 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        const lab = page.getByRole("figure", { name: LAB });
        const before = (await lab.boundingBox())!.height;
        for (const { name } of [...EDITS].reverse()) {
          await lab.locator("label").filter({ hasText: name }).click();
          expect(Math.abs((await lab.boundingBox())!.height - before), name).toBeLessThanOrEqual(1);
        }
        // 실패 줄이 보이는 상태에서 색 대비까지 본다
        await lab.locator("label").filter({ hasText: EDITS[1].name }).click();
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("처음 고른 결과가 그대로 읽힌다", async ({ page }) => {
    await page.goto(POST);
    await expect(page.getByRole("figure", { name: LAB }).locator("[aria-live]")).toContainText(EDITS[0].told);
  });
});
