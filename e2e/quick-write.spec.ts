/** Claude 빠른 쓰기 글: 누를 키 찾기 */
import { clashOf, comboOf, COMPUTERS, JOBS, KEYS_NOTE } from "../src/lib/quick-write";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "claude-quick-write-explained";
const POST = `/blog/${SLUG}`;
const LAB = "빠른 쓰기에서 누를 키 찾기";
/** 직접 쓴 글처럼 읽혀야 한다 */
const BANNED = ["결론부터", "한 줄 요약", "—"];
const [WINDOWS, MAC] = COMPUTERS;
const [DICTATE, SPEAK, TYPE] = JOBS;

test.describe("자료", () => {
  test("단축키가 공식 도움말의 기본값과 같다", () => {
    expect([DICTATE, SPEAK, TYPE].map((job) => comboOf(job, WINDOWS))).toEqual(["오른쪽 Ctrl", "오른쪽 Ctrl + 오른쪽 Shift", "오른쪽 Alt"]);
    expect([DICTATE, SPEAK, TYPE].map((job) => comboOf(job, MAC))).toEqual(["오른쪽 Command", "오른쪽 Command + 오른쪽 Option", "오른쪽 Option"]);
  });

  test("한국어 입력기와 겹치는 키는 윈도우에서만 알린다", () => {
    expect(clashOf(DICTATE, WINDOWS)).toContain("한자");
    expect(clashOf(TYPE, WINDOWS)).toContain("한/영 키로도");
    for (const job of JOBS) expect(clashOf(job, MAC)).toBe("");
  });
});

test.describe("글", () => {
  const post = blogs.find(({ slug }) => slug === SLUG)!;

  test("찾는 말이 있고, 한국어는 확인 못 했다는 것과 한자 키 원인이 추측이라는 것을 밝힌다", async ({ page }) => {
    expect(post.draft).toBe(false);
    expect(post.title).toContain("quick write");
    expect(post.tldr).toHaveLength(3);
    const text = [post.title, post.description, ...(post.tldr ?? []), post.body].join("\n");
    for (const phrase of BANNED) expect(text, phrase).not.toContain(phrase);
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    await expect(prose).toContainText("이건 제 추측이에요");
    await expect(prose).toContainText("된다는 말도 안 된다는 말도 찾지 못했어요");
    expect(await prose.innerText()).not.toContain("**");
  });

  test("공식 글, 도움말, 입력기 문서에 링크가 있다", async ({ page }) => {
    await page.goto(POST);
    for (const href of ["https://claude.com/resources/articles/talk-instead-of-type", "https://support.claude.com/en/articles/18981055", "https://learn.microsoft.com/en-us/globalization/input/korean-ime", "https://learn.microsoft.com/en-us/windows/win32/inputdev/virtual-key-codes", "https://github.com/anomalyco/rune/issues/12031", "https://github.com/anthropics/claude-code/issues/121486"]) {
      expect(await page.locator(`.lab-prose a[href="${href}"]`).count(), href).toBeGreaterThan(0);
    }
  });

  test("에어팟 설명에 애플과 마이크로소프트 출처가 있고, 직접 시험하지 않았다는 것을 밝힌다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    await expect(prose.getByRole("heading", { name: "에어팟에 대고 말하고 싶다면" })).toBeVisible();
    await expect(prose).toContainText("에어팟으로 시험해 보지도 못했어요");
    for (const href of ["https://support.apple.com/ko-kr/108786", "https://support.apple.com/ko-kr/108764", "https://support.apple.com/ko-kr/102217", "https://support.microsoft.com/ko-kr/windows/hardware/bluetooth/pair-a-bluetooth-device-in-windows", "https://support.microsoft.com/ko-kr/windows/hardware/drivers/how-to-set-up-and-test-microphones-in-windows", "https://support.microsoft.com/ko-kr/windows/hardware/drivers/fix-microphone-problems"]) {
      expect(await prose.locator(`a[href="${href}"]`).count(), href).toBeGreaterThan(0);
    }
  });

  test("사이트맵과 RSS에 나오고, 리더에는 도판 대신 글을 준다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [KEYS_NOTE, ...COMPUTERS.flatMap((computer) => JOBS.map((job) => comboOf(job, computer)))]) expect(item, text).toContain(text);
  });
});

test.describe("도판", () => {
  test("고른 컴퓨터와 할 일에 맞는 키만 눌린다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const live = lab.locator("[aria-live]");
    for (const computer of COMPUTERS) {
      await lab.getByText(computer.name, { exact: true }).click();
      for (const job of JOBS) {
        await lab.locator("label").filter({ hasText: job.name }).click();
        await expect(live).toContainText(comboOf(job, computer));
        await expect(live).toContainText(clashOf(job, computer));
        const down = await lab.locator(".qw-key[data-down]").evaluateAll((keys) => keys.map((key) => key.getAttribute("data-key")).sort());
        expect(down).toEqual([...job.keys[computer.id]].sort());
      }
    }
    diag.assertClean("누를 키 찾기");
  });

  test("키보드로 바꿀 수 있다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.getByRole("radio", { name: "윈도우" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: "맥" })).toBeChecked();
    await expect(lab.locator("[aria-live]")).toContainText("오른쪽 Command");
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
        for (const { name } of [...JOBS, MAC]) {
          await lab.locator("label").filter({ hasText: name }).click();
          expect(Math.abs((await lab.boundingBox())!.height - before), name).toBeLessThanOrEqual(1);
        }
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("처음 고른 키와 설명이 그대로 읽힌다", async ({ page }) => {
    await page.goto(POST);
    await expect(page.getByRole("figure", { name: LAB }).locator("[aria-live]")).toContainText(comboOf(DICTATE, WINDOWS));
  });
});
