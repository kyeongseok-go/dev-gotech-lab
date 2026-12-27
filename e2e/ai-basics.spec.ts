/** "AI 알고 쓰기" 연재의 틀과 첫 편: 다음 낱말 뽑기 도판, 3분 실습 상자, 연재 지도 */
import { gzipSync } from "node:zlib";
import { AI_BASICS, AI_BASICS_GROUPS, mapRows } from "../src/lib/ai-basics";
import {
  ALL_SENTENCES, explainStep, isFinished, LAB_NOTE, optionsAt, type Path, rollIndex, rollToEnd, SCALE, sentenceAt, START, subjectMark, treeLines,
} from "../src/lib/next-word";
import { SERIES } from "../src/lib/series";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "ai-basics-01-next-word";
const POST = `/blog/${SLUG}`;
const LAB = "다음 낱말을 골라 문장 이어 쓰기";
const MAP = "AI 알고 쓰기 연재 지도";

/** 글의 개요(OUTLINE-01.md)에 적은 예문 나무. 괄호 안은 열 칸 가운데 채우는 칸 수 */
const DESIGN_TREE = `
커피를 (5)
  마셨어요. (6)
  한 잔 (3)
    내렸어요. (6)
    샀어요. (4)
  쏟았어요. (1)
햇살이 (2)
  들어왔어요. (5)
  비쳤어요. (4)
  반가웠어요. (1)
국을 (2)
  끓였어요. (6)
  먹었어요. (4)
이불 (1)
  속에서 (10)
    나오기 싫었어요. (7)
    뒹굴었어요. (3)
`;

/** 주사위가 낼 값을 차례로 정해 둔다 */
const fixedRolls = (values: readonly number[]) => {
  const left = [...values];
  return () => left.shift() ?? 0;
};

test.describe("연재 묶음", () => {
  test("ai-basics 묶음이 주소에서 순서를 읽는다", () => {
    const def = SERIES.find(({ id }) => id === "ai-basics")!;
    expect(def.title).toBe("AI 알고 쓰기");
    expect(def.pattern.exec(SLUG)?.[1]).toBe("01");
    expect(def.pattern.test("ai-basics")).toBe(false);
    // 다른 연재의 주소와 겹치지 않는다
    for (const other of SERIES.filter(({ id }) => id !== "ai-basics")) expect(other.pattern.test(SLUG)).toBe(false);
  });

  test("열세 편이 네 묶음에 빠짐없이 한 번씩 들어 있고 주소가 묶음의 규칙을 따른다", () => {
    const def = SERIES.find(({ id }) => id === "ai-basics")!;
    expect(AI_BASICS).toHaveLength(13);
    expect(AI_BASICS.map(({ slug }) => Number(def.pattern.exec(slug)![1]))).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    expect(AI_BASICS_GROUPS.flatMap(({ parts }) => parts).sort((a, b) => a - b)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    for (const { question } of AI_BASICS) expect(question).toMatch(/\?$/);
  });

  test("지도는 공개된 편만 잇고 나머지는 준비 중으로 둔다", () => {
    const rows = mapRows(SLUG, [SLUG, AI_BASICS[2].slug]);
    expect(rows.map(({ state }) => state)).toEqual(["here", "soon", "open", ...Array(10).fill("soon")]);
    expect(rows[2].href).toBe(`/blog/${AI_BASICS[2].slug}`);
    expect(rows.filter(({ href }) => href).map(({ part }) => part)).toEqual([3]);
  });
});

test.describe("다음 낱말 뽑기의 계산", () => {
  test("예문 나무가 개요에 적은 것과 같다", () => {
    expect(treeLines().join("\n")).toBe(DESIGN_TREE.trim());
  });

  test("칸 수는 1부터 10까지이고, 한 자리의 후보를 더해도 열 칸을 넘지 않는다", () => {
    const visit = (path: Path) => {
      const options = optionsAt(path);
      if (options.length === 0) return;
      for (const { weight } of options) expect(Number.isInteger(weight) && weight >= 1 && weight <= SCALE).toBe(true);
      expect(options.reduce((sum, { weight }) => sum + weight, 0)).toBeLessThanOrEqual(SCALE);
      options.forEach((_, i) => visit([...path, i]));
    };
    visit([]);
  });

  test("주사위는 칸 수만큼의 몫으로 고른다", () => {
    const first = optionsAt([]);
    const picked = (random: number) => first[rollIndex(first, random)].word;
    expect([0, 0.499, 0.5, 0.699, 0.7, 0.899, 0.9, 0.999].map(picked)).toEqual(["커피를", "커피를", "햇살이", "햇살이", "국을", "국을", "이불", "이불"]);
    // 후보가 하나뿐이면 늘 그것이다
    expect([0, 0.5, 0.999].map((random) => rollIndex(optionsAt([3]), random))).toEqual([0, 0, 0]);
    expect(() => rollIndex([], 0.5)).toThrow(/후보가 없/);
  });

  test("끝까지 뽑으면 마침표로 끝나는 문장이 되고, 같은 시작에서 열한 가지가 나온다", () => {
    expect(sentenceAt(rollToEnd([], fixedRolls([0, 0])))).toBe("오늘 아침에 따뜻한 커피를 마셨어요.");
    expect(sentenceAt(rollToEnd([], fixedRolls([0, 0.7, 0.9])))).toBe("오늘 아침에 따뜻한 커피를 한 잔 샀어요.");
    expect(sentenceAt(rollToEnd([], fixedRolls([0.95, 0.5, 0.2])))).toBe("오늘 아침에 따뜻한 이불 속에서 나오기 싫었어요.");
    expect(sentenceAt(rollToEnd([1], fixedRolls([0.95])))).toBe("오늘 아침에 따뜻한 햇살이 반가웠어요.");
    expect(ALL_SENTENCES).toHaveLength(11);
    expect(new Set(ALL_SENTENCES).size).toBe(11);
    for (const sentence of ALL_SENTENCES) expect(sentence).toMatch(new RegExp(`^${START} .+\\.$`));
    expect(isFinished([0, 0])).toBe(true);
    expect(isFinished([0, 1])).toBe(false);
    expect(() => optionsAt([9])).toThrow(/없는 자리/);
  });

  test("받침에 따라 이·가를 가려 읽어 준다", () => {
    expect(["커피를", "햇살이", "이불", "한 잔", "마셨어요.", "속에서"].map(subjectMark)).toEqual(["이", "가", "이", "이", "가", "가"]);
  });

  test("설명 문장이 고른 방법과 끝났는지를 말한다", () => {
    expect(explainStep([], "start")).toBe(`"${START}" 뒤에 올 낱말을 고르거나 주사위로 뽑아 보세요.`);
    expect(explainStep([0], "pick")).toBe("\"커피를\"을 골라 붙였어요. 이어서 다음 낱말을 골라 보세요.");
    expect(explainStep([0], "roll")).toBe("주사위로 \"커피를\"이 뽑혔어요. 이어서 다음 낱말을 골라 보세요.");
    expect(explainStep([0, 0], "roll")).toBe("주사위로 \"마셨어요.\"가 뽑혔어요. 문장이 끝났어요. \"다시 뽑기\"를 눌러 다른 문장이 나오는지 보세요.");
    expect(explainStep([2, 1], "pick")).toBe("\"먹었어요.\"를 골라 붙였어요. 문장이 끝났어요. \"다시 뽑기\"를 눌러 다른 문장이 나오는지 보세요.");
    expect(explainStep([2, 0], "reroll")).toBe("주사위로 끝까지 뽑은 문장이에요. \"오늘 아침에 따뜻한 국을 끓였어요.\" 한 번 더 눌러 보세요.");
  });
});

test.describe("다음 낱말 뽑기 도판", () => {
  test("키보드만으로 낱말을 골라 문장을 끝내고 처음으로 돌아간다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const status = lab.getByRole("status");
    const options = lab.getByRole("group", { name: "다음에 올 낱말 후보" }).getByRole("button");
    const once = lab.getByRole("button", { name: "주사위로 한 낱말" });
    const reset = lab.getByRole("button", { name: "처음부터 다시" });
    await expect(status).toHaveText(explainStep([], "start"));
    await expect(options).toHaveText(optionsAt([]).map(({ word }) => new RegExp(`^${word}`)));
    await expect(reset).toHaveAttribute("aria-disabled", "true");

    // 넷째 후보(이불)를 고르면 후보가 하나만 남는다
    await options.nth(3).focus();
    await page.keyboard.press("Enter");
    await expect(status).toHaveText(explainStep([3], "pick"));
    await expect(options).toHaveCount(1);
    // 고른 뒤에도 초점이 도판 안에 남아 이어서 누를 수 있다
    await expect(options.first()).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(status).toHaveText(explainStep([3, 0, 0], "pick"));
    await expect(lab.locator(".nw-strip")).toHaveText(new RegExp(sentenceAt([3, 0, 0]).replace(/\s+/g, "\\s*").replace(".", "\\.")));
    await expect(options).toHaveCount(0);
    await expect(once).toHaveAttribute("aria-disabled", "true");
    await expect(lab.locator(".nw-made li")).toHaveText([sentenceAt([3, 0, 0])]);

    await reset.press("Enter");
    await expect(status).toHaveText(explainStep([], "start"));
    await expect(options).toHaveCount(4);
    // 만든 문장은 처음으로 돌아가도 남는다
    await expect(lab.locator(".nw-made li")).toHaveCount(1);
    diag.assertClean("다음 낱말 뽑기 도판");
  });

  test("다시 뽑기를 세 번 누르면 같은 시작에서 세 문장이 쌓인다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const rolls = [[0, 0], [0.6, 0.95], [0.95, 0.3, 0.8]];
    await page.evaluate((values) => {
      const left = values.flat();
      Math.random = () => left.shift() ?? 0;
    }, rolls);
    const wanted = rolls.map((values) => rollToEnd([], fixedRolls(values)));
    for (const [i, path] of wanted.entries()) {
      await lab.getByRole("button", { name: "다시 뽑기" }).press("Enter");
      await expect(lab.getByRole("status")).toHaveText(explainStep(path, "reroll"));
      await expect(lab.locator(".nw-made li")).toHaveCount(i + 1);
    }
    await expect(lab.locator(".nw-made li")).toHaveText(wanted.map(sentenceAt));
    expect(new Set(wanted.map(sentenceAt)).size).toBe(3);

    // 한 낱말씩 뽑아도 같은 규칙을 따른다
    await lab.getByRole("button", { name: "처음부터 다시" }).click();
    await page.evaluate(() => { Math.random = () => 0.75; });
    await lab.getByRole("button", { name: "주사위로 한 낱말" }).click();
    await expect(lab.getByRole("status")).toHaveText(explainStep([2], "roll"));
  });

  test("막대의 길이가 칸 수와 같고, 지어낸 값이라는 설명이 있다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const shares = await lab.locator(".nw-bar").evaluateAll((bars) => bars.map((bar) => bar.firstElementChild!.getBoundingClientRect().width / bar.getBoundingClientRect().width));
    const wanted = optionsAt([]).map(({ weight }) => weight / SCALE);
    expect(shares).toHaveLength(wanted.length);
    for (const [i, share] of wanted.entries()) expect(Math.abs(shares[i] - share)).toBeLessThan(0.02);
    await expect(lab.getByText(LAB_NOTE)).toBeVisible();
    // 숫자로 된 확률은 보여 주지 않는다
    await expect(lab).not.toContainText("%");
  });

  test("움직임을 줄이면 낱말이 바로 붙는다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: LAB });
      await lab.scrollIntoViewIfNeeded();
      return lab.evaluate(async (el) => {
        [...el.querySelectorAll("button")].find((b) => b.textContent === "다시 뽑기")?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a instanceof CSSAnimation).length;
      });
    };
    expect(await running("no-preference")).toBeGreaterThan(0);
    expect(await running("reduce")).toBe(0);
  });
});

test.describe("화면", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        const check = async () => {
          expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
          expect(await seriousA11yViolations(page)).toEqual([]);
        };
        await check();
        const lab = page.getByRole("figure", { name: LAB });
        // 가장 긴 문장을 만들고, 문장을 여럿 쌓아도 넘치지 않는다
        const options = lab.getByRole("group", { name: "다음에 올 낱말 후보" }).getByRole("button");
        for (const index of [3, 0, 0]) await options.nth(index).click();
        for (let i = 0; i < 6; i += 1) await lab.getByRole("button", { name: "다시 뽑기" }).click();
        await check();
        // 낱말 카드가 도판 밖으로 나가지 않는다
        expect(await lab.evaluate((el) => {
          const edge = el.getBoundingClientRect();
          return [...el.querySelectorAll(".nw-card, .nw-option, .stage-control")].filter((one) => {
            const box = one.getBoundingClientRect();
            return box.left < edge.left - 1 || box.right > edge.right + 1;
          }).length;
        })).toBe(0);
      });
    }
  }
});

test.describe("글", () => {
  test("제목에 편 번호가 없고, 출처와 실습 상자와 연재 지도가 있다", async ({ page }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.title).not.toMatch(/\d\s*편|^\d/);
    expect(post.tldr).toHaveLength(3);
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const href of [
      "https://help.openai.com/en/articles/7842364-how-chatgpt-and-our-language-models-are-developed",
      "https://platform.claude.com/docs/en/about-claude/glossary",
      "https://storage.courtlistener.com/recap/gov.uscourts.nysd.575368/gov.uscourts.nysd.575368.54.0_4.pdf",
      "https://www.frontiersin.org/journals/computer-science/articles/10.3389/fcomp.2026.1915035/full",
      "https://help.openai.com/en/articles/9237897-chatgpt-search",
      "https://www.anthropic.com/research/tracing-thoughts-language-model",
      "https://openai.com/index/why-language-models-hallucinate/",
    ]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    // 해 보지 않은 실습을 해 본 것처럼 쓰지 않는다
    await expect(prose).not.toContainText("해 보니");
    await expect(prose.getByRole("complementary", { name: "3분 실습: 같은 질문을 세 번 해 보기" })).toContainText("가을 하늘을 한 문장으로 표현해 줘.");

    const map = prose.getByRole("navigation", { name: MAP });
    await expect(map.locator("li[data-state]")).toHaveCount(13);
    await expect(map.locator('[aria-current="page"]')).toContainText(AI_BASICS[0].question);
    // 아직 없는 편은 링크 없이 준비 중이다
    const open = AI_BASICS.filter(({ slug }) => slug !== SLUG && blogs.some((post) => post.slug === slug));
    await expect(map.locator("a")).toHaveCount(open.length);
    await expect(map.locator('li[data-state="soon"]')).toHaveCount(12 - open.length);
    for (const item of await map.locator('li[data-state="soon"]').all()) await expect(item).toContainText("준비 중");
  });

  test("사이트맵과 RSS에 나오고, 리더에서는 도판 대신 글로 읽힌다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain(LAB_NOTE);
    for (const sentence of ALL_SENTENCES) expect(item).toContain(sentence);
    expect(item).toContain("같은 질문을 세 번 해 보기");
    for (const { question } of AI_BASICS) expect(item).toContain(question);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("누르지 못해도 후보와 막대, 나올 수 있는 문장이 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.locator(".nw-strip")).toContainText(START);
    await expect(lab.locator(".nw-bar")).toHaveCount(4);
    await expect(lab.getByRole("button", { name: "다시 뽑기" })).toBeHidden();
    await expect(lab.locator("noscript p")).toContainText(ALL_SENTENCES[0]);
    await expect(page.getByRole("navigation", { name: MAP }).locator("li[data-state]")).toHaveCount(13);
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
  const marker = "주사위로 한 낱말";
  expect((await scriptsOf("/blog/hello-world")).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
