/** 화네스 엔지니어링 글: 화난 말에서 조건 골라내기 */
import { explainSift, PIECES, sift, SIFT_NOTE, SIFTS, todosOf } from "../src/lib/rage-sifter";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "rage-harness-engineering-explained";
const POST = `/blog/${SLUG}`;
const LAB = "화난 말에서 조건 골라내기";
/** 직접 쓴 글처럼 읽혀야 하고, 해 보지 않은 실험을 한 것처럼 적지 않는다 */
const BANNED = ["결론부터", "한 줄 요약", "—", "써 보니", "실험해 보니", "해 봤더니"];

test.describe("자료의 계산", () => {
  test("화만 남기면 할 일이 0가지, 조건만 남기면 그대로와 같은 가짓수다", () => {
    expect(todosOf(sift("heat"))).toEqual([]);
    expect(todosOf(sift("ask"))).toEqual(todosOf(PIECES));
    expect(todosOf(PIECES)).toHaveLength(3);
    expect(explainSift("heat")).toContain("0가지");
    expect(explainSift("ask")).toContain("3가지");
  });

  test("화와 조건을 합치면 원래 말이 되고, 조건에는 모두 할 일이 있다", () => {
    expect(sift("heat").length + sift("ask").length).toBe(PIECES.length);
    expect(PIECES.every(({ kind, todo }) => (kind === "ask") === Boolean(todo))).toBe(true);
  });

  test("예시에 적은 날짜는 정말 토요일이다", () => {
    expect(new Date(Date.UTC(2027, 2, 13)).getUTCDay()).toBe(6);
  });
});

test.describe("글", () => {
  const post = blogs.find(({ slug }) => slug === SLUG)!;

  test("제목, 설명, 첫 문단에 찾는 말이 있고 금지한 표현이 없다", async ({ page }) => {
    expect(post.draft).toBe(false);
    expect(post.title).toContain("화네스 엔지니어링");
    expect(post.description).toContain("화네스 엔지니어링");
    expect(post.tldr).toHaveLength(3);
    const text = [post.title, post.description, ...(post.tldr ?? []), post.body].join("\n");
    for (const phrase of BANNED) expect(text, phrase).not.toContain(phrase);
    await page.goto(POST);
    await expect(page.locator(".lab-prose p").first()).toContainText("화네스 엔지니어링");
    expect(await page.locator(".lab-prose").innerText()).not.toContain("**");
  });

  test("에이전트 수 글로 이어지고, 원본 방송과 논문에 링크가 있다", async ({ page }) => {
    expect(post.links).toContain("do-more-agents-help-explained");
    await page.goto(POST);
    for (const href of ["https://www.youtube.com/watch?v=C3nuKQN_JUE", "https://arxiv.org/abs/2605.29027", "https://aclanthology.org/2024.paclic-1.86/", "https://www.youtube.com/watch?v=iByqWhCRfhc"]) {
      expect(await page.locator(`.lab-prose a[href="${href}"]`).count(), href).toBeGreaterThan(0);
    }
  });

  test("사이트맵과 RSS에 나오고, 리더에는 도판 대신 글을 준다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [SIFT_NOTE, ...SIFTS.map(({ id }) => explainSift(id)), ...PIECES.map((piece) => piece.text)]) expect(item, text).toContain(text);
  });
});

test.describe("도판", () => {
  test("고른 것에 따라 남는 말과 할 일이 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.locator(".rage-live .rage-piece")).toHaveCount(PIECES.length);
    await expect(lab.getByRole("listitem")).toHaveCount(3);
    await lab.getByText("화만 남기기").click();
    await expect(lab.locator("[aria-live]")).toContainText(explainSift("heat"));
    await expect(lab.getByRole("listitem")).toHaveCount(0);
    await lab.getByText("조건만 남기기").click();
    await expect(lab.locator("[aria-live]")).toContainText(explainSift("ask"));
    await expect(lab.locator(".rage-live")).not.toContainText("정신 안 차려");
    diag.assertClean("화 골라내기");
  });

  test("키보드로 바꿀 수 있다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.getByRole("radio", { name: "그대로" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: "화만 남기기" })).toBeChecked();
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
        expect(await seriousA11yViolations(page)).toEqual([]);
        const lab = page.getByRole("figure", { name: LAB });
        const before = (await lab.boundingBox())!.height;
        for (const name of ["화만 남기기", "조건만 남기기"]) {
          await lab.getByText(name).click();
          expect(Math.abs((await lab.boundingBox())!.height - before), name).toBeLessThanOrEqual(1);
        }
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("예시와 할 일이 그대로 읽힌다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    for (const { text } of PIECES) await expect(lab).toContainText(text);
    for (const todo of todosOf(PIECES)) await expect(lab).toContainText(todo);
  });
});
