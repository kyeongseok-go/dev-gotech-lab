/** "AI 알고 쓰기" 다섯째 글: 학습 마감과 검색을 보는 날짜 띠 도판과 글 */
import { gzipSync } from "node:zlib";
import { AI_BASICS, mapRows } from "../src/lib/ai-basics";
import {
  cellsOf, CHECKED, cutoffLabel, explain, FIRST, HEADLINES, type Kind, kindOf, LAB_NOTE, modelOf, MODELS, monthLabel, MONTHS, outcomeLines, PICK_IDS, PICKS, REACH, SOURCES, stepMonth, TABLE_COLUMNS, tableRows, TODAY_LABEL, zoneOf,
} from "../src/lib/cutoff-band";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "ai-basics-05-cutoff-and-search";
const SERIES = ["ai-basics-01-next-word", "ai-basics-02-tokens", "ai-basics-03-context-window", "ai-basics-04-ask-well", SLUG];
const [FIRST_SLUG, , THIRD_SLUG, FOURTH_SLUG] = SERIES;
const POST = `/blog/${SLUG}`;
const LAB = "학습 마감과 검색을 보는 날짜 띠";
const MAP = "AI 알고 쓰기 연재 지도";
const KINDS: readonly Kind[] = ["inside", "edge", "outside-alone", "outside-search"];
/** 설명 문장이 넘지 말아야 할 말: 맞게 답한다, 정확하다, 안다고 잘라 말하기 */
const OVERCLAIM = /정확해요|정확하게 답|맞게 답해요|알고 있어요|다 알아요|틀리지 않/;

test.describe("확인해 둔 날짜", () => {
  test("모델 열두 개의 마감이 공식 표기와 함께 있고 확인한 날이 적혀 있다", () => {
    expect(CHECKED).toBe("2026-12-29");
    expect(MODELS).toHaveLength(12);
    expect(MODELS.map(({ name, original }) => `${name}: ${original}`)).toEqual([
      "Claude Fable 5.2: Jun 2026", "Claude Opus 5.6: Oct 2026", "Claude Sonnet 5.6: Oct 2026", "Claude Haiku 5.5: Jun 2026",
      "GPT-6.3 Astra: May 18, 2026", "GPT-6.2 Sol: Jun 1, 2026", "GPT-6.1 Terra: Jun 1, 2026", "GPT-6 Luna: May 18, 2026",
      "Gemini 4 Carbon: March 2026", "Gemini 4 Neon: March 2026", "Gemini 4 Hydrogen: March 2026", "Gemini Helium: March 2026",
    ]);
    // 우리말 날짜가 원문 표기와 같은 달, 같은 날이다
    const english = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (const model of MODELS) {
      expect(model.original.startsWith(english[model.month])).toBe(true);
      expect(model.original.endsWith("2026")).toBe(true);
      expect(cutoffLabel(model)).toBe(model.day ? `2026년 ${model.month}월 ${model.day}일` : `2026년 ${model.month}월`);
      if (model.day) expect(model.original).toContain(` ${model.day},`);
    }
    expect(Math.min(...MODELS.map(({ month }) => month))).toBe(3);
    expect(Math.max(...MODELS.map(({ month }) => month))).toBe(10);
    expect(SOURCES.map(({ href }) => href)).toEqual([
      "https://platform.claude.com/docs/en/about-claude/models/overview", "https://developers.openai.com/api/docs/models", "https://deepmind.google/models/model-cards/",
    ]);
  });

  test("그림에서 고르는 넷은 회사마다 하나 이상이고 마감 달이 서로 다르다", () => {
    expect(PICKS.map(({ name }) => name)).toEqual(["Gemini 4 Carbon", "GPT-6.3 Astra", "Claude Fable 5.2", "Claude Opus 5.6"]);
    expect(PICKS.map(({ month }) => month)).toEqual([3, 5, 6, 10]);
    expect(new Set(PICKS.map(({ source }) => source)).size).toBe(3);
    expect(FIRST).toEqual({ model: "gemini-4-carbon", month: 12, search: false });
    expect(() => modelOf("없는-모델")).toThrow();
  });
});

test.describe("띠 계산", () => {
  test("마감 달보다 앞은 안쪽, 마감이 든 달은 걸친 달, 뒤는 바깥이다", () => {
    expect([zoneOf(5, 4), zoneOf(5, 5), zoneOf(5, 6)]).toEqual(["inside", "edge", "outside"]);
    expect([kindOf("inside", false), kindOf("inside", true), kindOf("edge", true), kindOf("outside", false), kindOf("outside", true)]).toEqual(["inside", "inside", "edge", "outside-alone", "outside-search"]);
    expect([stepMonth(1, -1), stepMonth(1, 1), stepMonth(12, 1), stepMonth(12, -1)]).toEqual([1, 2, 12, 11]);
    for (const { id, month: cutoff } of MODELS) {
      for (const search of [false, true]) {
        const cells = cellsOf(id, search);
        expect(cells.map(({ month }) => month)).toEqual(MONTHS);
        expect(cells.filter(({ zone }) => zone === "inside")).toHaveLength(cutoff - 1);
        expect(cells.filter(({ zone }) => zone === "edge").map(({ month }) => month)).toEqual([cutoff]);
        // 다리는 검색을 붙였을 때 마감 뒤의 달에만 놓인다
        expect(cells.filter(({ bridged }) => bridged).map(({ month }) => month)).toEqual(search ? MONTHS.filter((m) => m > cutoff) : []);
      }
    }
  });

  test("설명 문장이 닿는 길까지만 말하고, 맞게 답한다고 말하지 않는다", () => {
    expect(explain("gemini-4-carbon", 12, false)).toBe("Gemini 4 Carbon의 학습 마감은 2026년 3월이에요. 2026년 12월은 마감 뒤라, 이때의 일은 모델이 배운 글의 범위 밖이에요. 검색을 붙이지 않으면 모델 혼자서는 닿지 못해요.");
    expect(explain("gemini-4-carbon", 12, true)).toBe("Gemini 4 Carbon의 학습 마감은 2026년 3월이에요. 2026년 12월은 마감 뒤예요. 검색을 붙이면 앱이 그때 웹에서 읽어 온 글을 바탕으로 답할 수 있어요. 읽어 온 글이 낡았거나 틀릴 수 있어서, 출처를 열어 확인하는 일이 남아요.");
    expect(explain("gpt-6-3-astra", 5, false)).toBe("GPT-6.3 Astra의 학습 마감은 2026년 5월 18일이에요. 2026년 5월은 마감이 든 달이에요. 이 달 가운데 어디까지가 배운 글에 들어 있는지는 회사가 적은 방식마다 달라요.");
    expect(explain("claude-opus-5-6", 2, true)).toBe("Claude Opus 5.6의 학습 마감은 2026년 10월이에요. 2026년 2월은 그 앞이라, 이때의 일은 모델이 배운 글에 들어 있을 수 있어요. 들어 있다고 늘 맞게 답한다는 뜻은 아니에요. 검색을 붙여 두면 앱이 필요하다고 볼 때 웹을 읽기도 해요.");
    for (const { id } of MODELS) for (const month of MONTHS) for (const search of [false, true]) {
      const line = explain(id, month, search);
      expect(line).toContain(cutoffLabel(modelOf(id)));
      expect(line).toContain(monthLabel(month));
      expect(line).not.toMatch(OVERCLAIM);
    }
    for (const text of [...Object.values(HEADLINES), ...Object.values(REACH)]) expect(text).not.toMatch(OVERCLAIM);
    expect(Object.keys(HEADLINES)).toEqual(KINDS);
    for (const word of ["2026년 12월 29일에 회사의 공식 페이지에서 확인", "개발자용 모델 표와 모델 카드", "앱과 요금제마다 달라요", "달 단위로 어림", "모델을 불러 본 결과가 아니에요", "AI의 답은 이 그림에 없어요", "멈춰 있어요"]) expect(LAB_NOTE).toContain(word);
    expect(TODAY_LABEL).toBe("오늘(12월 29일)");
  });

  test("리더에 싣는 표가 모델마다 한 줄이고, 네 가지 경우가 한 줄씩 있다", () => {
    expect(TABLE_COLUMNS).toEqual(["모델", "학습 마감", "원문 표기", "적힌 곳"]);
    const rows = tableRows();
    expect(rows).toHaveLength(MODELS.length);
    expect(rows[0]).toEqual(["Claude Fable 5.2", "2026년 6월", "Jun 2026", "Anthropic 개발자 문서의 모델 표"]);
    expect(rows[4]).toEqual(["GPT-6.3 Astra", "2026년 5월 18일", "May 18, 2026", "OpenAI 개발자 문서의 모델 표"]);
    expect(rows.at(-1)).toEqual(["Gemini Helium", "2026년 3월", "March 2026", "Google DeepMind 모델 카드"]);
    const lines = outcomeLines();
    expect(lines).toHaveLength(4);
    expect(lines.map((line) => ["그 앞이라", "마감이 든 달", "혼자서는 닿지 못해요", "출처를 열어 확인"].findIndex((mark) => line.includes(mark)))).toEqual([0, 1, 2, 3]);
  });
});

test.describe("연재 지도", () => {
  test("다섯 편이 공개되면 서로를 잇는다", () => {
    const published = blogs.map(({ slug }) => slug);
    expect(published).toEqual(expect.arrayContaining(SERIES));
    expect(mapRows(SLUG, published).slice(0, 5).map(({ state }) => state)).toEqual(["open", "open", "open", "open", "here"]);
    expect(mapRows(FOURTH_SLUG, published)[4]).toMatchObject({ state: "open", href: POST });
  });

  test("넷째 글의 지도와 끝 문장에서 이 글로 넘어온다", async ({ page }) => {
    await page.goto(`/blog/${FOURTH_SLUG}`);
    const prose = page.locator(".lab-prose");
    await expect(prose.getByRole("navigation", { name: MAP }).locator(`a[href="${POST}"]`)).toContainText(AI_BASICS[4].question);
    await expect(prose.locator(`p a[href="${POST}"]`)).toHaveText("다음 글");
  });

  test("연재 띠에 이 글이 다섯째로 나온다", async ({ page }) => {
    const out = AI_BASICS.filter(({ slug }) => blogs.some((post) => post.slug === slug));
    await page.goto(POST);
    await expect(page.getByText(`05/${String(out.length).padStart(2, "0")}`, { exact: true })).toBeVisible();
    const band = page.locator('nav[aria-labelledby="series-title"]');
    await expect(band.locator("li")).toHaveCount(out.length);
    await expect(band.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(band.locator("li").nth(4)).toContainText(blogs.find(({ slug }) => slug === SLUG)!.title);
  });
});

test.describe("날짜 띠 도판", () => {
  test("키보드만으로 달을 옮기고 모델을 바꾸고 검색을 붙였다 뗀다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const status = lab.getByRole("status");
    const monthRadio = (month: number) => lab.getByRole("radio", { name: monthLabel(month), exact: true });
    const modelRadio = (name: string) => lab.getByRole("radio", { name: new RegExp(`^${name.replace(".", "\\.")}`) });
    const search = lab.getByRole("checkbox", { name: "검색 붙이기" });
    const back = lab.getByRole("button", { name: "한 달 앞으로" });
    const forward = lab.getByRole("button", { name: "한 달 뒤로" });
    const shows = async (id: string, month: number, on: boolean) => {
      const model = modelOf(id);
      const kind = kindOf(zoneOf(model.month, month), on);
      await expect(status).toHaveText(explain(id, month, on));
      await expect(lab.locator(".kc-head")).toHaveText(HEADLINES[kind]);
      await expect(lab.locator(".kc-facts dd")).toHaveText([monthLabel(month), cutoffLabel(model), REACH[kind]]);
      await expect(monthRadio(month)).toBeChecked();
      await expect(search).toBeChecked({ checked: on });
      const cells = cellsOf(id, on);
      await expect(lab.locator('.kc-cell[data-zone="inside"]')).toHaveCount(cells.filter(({ zone }) => zone === "inside").length);
      await expect(lab.locator('.kc-cell[data-zone="edge"]')).toHaveCount(1);
      await expect(lab.locator(".kc-cell[data-bridged]")).toHaveCount(cells.filter(({ bridged }) => bridged).length);
    };

    // 처음: 마감이 3월인 모델에 12월의 일을 묻고, 검색은 떨어져 있다
    await expect(lab.locator(".kc-cell")).toHaveCount(12);
    await expect(lab.locator(".kc-pick")).toHaveCount(PICK_IDS.length);
    await expect(modelRadio("Gemini 4 Carbon")).toBeChecked();
    await expect(forward).toHaveAttribute("aria-disabled", "true");
    await shows("gemini-4-carbon", 12, false);

    // 검색을 붙이면 마감 뒤의 아홉 달에 다리가 놓이고, 떼면 사라진다
    await search.focus();
    await page.keyboard.press("Space");
    await shows("gemini-4-carbon", 12, true);
    await expect(lab.locator(".kc-cell[data-bridged]")).toHaveCount(9);
    await page.keyboard.press("Space");
    await shows("gemini-4-carbon", 12, false);

    // 띠에서 화살표 키로 달을 옮긴다: 12월 → 11월
    await monthRadio(12).focus();
    await page.keyboard.press("ArrowLeft");
    await shows("gemini-4-carbon", 11, false);
    await expect(monthRadio(11)).toBeFocused();

    // 단추로도 옮긴다. 1월에서는 더 앞으로 가지 않는다
    await back.focus();
    for (let month = 10; month >= 1; month -= 1) await page.keyboard.press("Enter");
    await shows("gemini-4-carbon", 1, false);
    await expect(back).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    await shows("gemini-4-carbon", 1, false);
    await forward.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await shows("gemini-4-carbon", 3, false);

    // 모델을 바꾸면 묻는 달과 검색은 그대로 두고 마감만 옮겨진다
    await modelRadio("Gemini 4 Carbon").focus();
    await page.keyboard.press("ArrowRight");
    await expect(modelRadio("GPT-6.3 Astra")).toBeChecked();
    await shows("gpt-6-3-astra", 3, false);
    await modelRadio("Claude Opus 5.6").check({ force: true });
    await monthRadio(12).check({ force: true });
    await search.check({ force: true });
    await shows("claude-opus-5-6", 12, true);
    await expect(lab.locator(".kc-cell[data-bridged]")).toHaveCount(2);
    await expect(lab.getByText(LAB_NOTE)).toBeVisible();
    diag.assertClean("날짜 띠 도판");
  });

  test("움직임을 줄이면 다리와 표시가 바로 놓인다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: LAB });
      await lab.scrollIntoViewIfNeeded();
      return lab.evaluate(async (el) => {
        el.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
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
        const lab = page.getByRole("figure", { name: LAB });
        const check = async () => {
          expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
          expect(await seriousA11yViolations(page)).toEqual([]);
          expect(await lab.evaluate((el) => {
            const edge = el.getBoundingClientRect();
            return [...el.querySelectorAll(".kc-band, .kc-cell, .kc-mark, .pick-chip, .stage-control, .kc-key li, .kc-head, .kc-facts > div")].filter((one) => {
              const box = one.getBoundingClientRect();
              return box.left < edge.left - 1 || box.right > edge.right + 1;
            }).length;
          })).toBe(0);
        };
        await check();
        await lab.getByRole("checkbox", { name: "검색 붙이기" }).check({ force: true });
        await check();
        await lab.getByRole("radio", { name: /^Claude Opus 5\.6/ }).check({ force: true });
        await lab.getByRole("radio", { name: monthLabel(10), exact: true }).check({ force: true });
        await expect(lab.locator(".kc-head")).toHaveText(HEADLINES.edge);
        await check();
      });
    }
  }
});

test.describe("글", () => {
  test("제목과 줄인 문장이 본문만큼만 말하고, 출처와 실습 상자가 있다", async ({ page }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.title).not.toMatch(/\d\s*편|^\d/);
    expect(post.title).toBe("AI는 어제 일도 알까: 학습 마감과 검색");
    expect(post.tldr).toHaveLength(3);
    expect(post.date.slice(0, 10)).toBe("2026-12-29");
    // 줄인 문장: 누가 적었는지와 확인한 날을 밝히고, 검색하면 안다거나 정확하다고 잘라 말하지 않는다
    for (const short of [post.description ?? "", ...(post.tldr ?? [])]) {
      expect(short).toMatch(/도움말|공식 페이지|개발자용 표/);
      expect(short).not.toMatch(/정확해져요|정확해집니다|다 알아요|알 수 있어요|해결|45%/);
    }
    expect(`${post.description} ${post.tldr?.[0]}`).toContain("2026년 12월 29일");
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const href of [
      "https://platform.claude.com/docs/en/about-claude/models/overview",
      "https://platform.claude.com/docs/en/release-notes/system-prompts",
      "https://developers.openai.com/api/docs/models",
      "https://deepmind.google/models/model-cards/",
      "https://deepmind.google/models/model-cards/gemini-4-carbon/",
      "https://help.openai.com/en/articles/9237897-chatgpt-search",
      "https://support.claude.com/en/articles/10684626-enabling-and-using-web-search",
      "https://support.claude.com/en/articles/8525154-claude-is-providing-incorrect-or-misleading-responses-what-s-going-on",
      "https://claude.com/pricing",
      "https://gemini.google/overview/?hl=en",
      "https://support.google.com/gemini/answer/18648722?hl=en",
      "https://deepmind.google/models/model-cards/gemini-helium/",
      "https://help.openai.com/en/articles/20001354-gpt-6-and-other-models-in-chatgpt",
      "https://developers.openai.com/api/docs/models/chat-latest",
      "https://platform.claude.com/docs/en/release-notes/system-prompts/claude-opus-5-6",
      "https://support.google.com/gemini/answer/14143489?hl=en",
      "https://support.google.com/gemini/answer/13275745?hl=en",
      "https://www.ebu.ch/research/open/report/news-integrity-in-ai-assistants",
    ]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    // 근거를 찾지 못한 말, 해 보지 않은 일, 한 회사의 말을 넓힌 말, 줄여 버린 숫자, 지어낸 답을 쓰지 않는다
    for (const banned of ["흔한 오해", "짐작하기 쉬", "헷갈리기 쉬", "해 보니", "물어보니", "어느 AI든", "모든 AI", "결론부터", "한 줄 요약", "제 판단", "제 생각", "—", "₩", "$", "무조건", "AI의 답:", "45%가 틀", "검색하면 정확"]) await expect(prose).not.toContainText(banned);
    await expect(prose).toContainText("앞 글을 안 읽었다면 이것만");
    await expect(prose.locator(`li a[href="/blog/${FIRST_SLUG}"]:not(.basics-stop)`)).toHaveText("첫 글");
    await expect(prose.locator(`li a[href="/blog/${THIRD_SLUG}"]:not(.basics-stop)`)).toHaveText("셋째 글");
    // 개발자용 표와 앱 사이의 선, 공개 지시문의 단서, 숫자의 조건
    for (const line of [
      "위의 날짜는 개발자용 표와 모델 카드에 적힌 것이에요.",
      "요금제가 없으면 Helium을 쓴다고 해요",
      "무료와 Go 요금제의 채팅이 기본으로 GPT-6 Luna를 쓴다고 하고, 위 표에서 이 모델의 마감은 2026년 5월 18일이에요.",
      "거기에 적힌 마감은 2026년 4월 20일이에요. 이 둘이 같은 모델인지는 두 페이지 어디에도 적혀 있지 않아요.",
      "Gemini와 ChatGPT의 도움말에 마감 날짜가 직접 적혀 있지는 않았어요.",
      "31%라는 평균은 한 곳에 크게 쏠린 숫자예요.",
      "chatgpt.com에서는 보내기 전에 입력 칸의 + 단추에서",
      "이 지시문은 개발자가 Claude를 직접 불러 쓰는 API에는 적용되지 않는다고 같은 페이지에 적혀 있어요.",
      "공개된 것은 웹 검색이 꺼진 일부 대화에서 쓰는 한 가지 판이에요.",
      "Opus 5.6의 판에는 이 문장이 없고 위의 한 곳에만 빈칸이 남아 있어요.",
      "ChatGPT와 Gemini 앱이 오늘 날짜를 모델에 어떻게 알려 주는지는 확인하지 못했어요.",
      "뒤의 문장은 도움말에 적힌 말이 아니라, 도움말과 셋째 글을 이어 본 것이에요.",
      "출처가 붙었다고 그 답이 맞다는 뜻은 아니에요.",
      "공통 질문에 대한 답 2,709개 가운데 45%에 중대한 문제가 하나 이상 있었고, 31%에는 출처에 중대한 문제가 있었다고 해요.",
      "뉴스 질문만 다뤘고, 2025년 중반의 무료 버전 넷에서 나온 답이에요.",
      "본문에는 2024년 7월 25일에 마지막으로 고쳤다고 적혀 있어요.",
      "EBU와 BBC의 보고서는 69쪽 가운데 3쪽, 7쪽에서 10쪽, 15쪽에서 18쪽을 읽었어요.",
    ]) await expect(prose).toContainText(line);
    await expect(prose.locator("code", { hasText: "{{currentDateTime}}" }).first()).toBeVisible();

    const tryIt = prose.getByRole("complementary", { name: "3분 실습: 마감 뒤의 일을 묻고 출처를 열어 보기" });
    await expect(tryIt.locator("ol > li")).toHaveCount(5);
    await expect(tryIt).toContainText("오늘이 며칠이야? 그걸 어떻게 알았어?");
    await expect(tryIt).toContainText("먼저 입력 칸 근처에 적힌 모델 이름을 봐 두세요.");
    await expect(tryIt).toContainText("웹 검색은 하지 말고 답해 줘.");
    await expect(tryIt).toContainText("직접 돌려 본 결과는 아니에요");
    await expect(tryIt).toContainText("어떤 답이 나올지는 적지 않았어요");
    await expect(tryIt).toContainText("답은 보낼 때마다 달라질 수 있어요");

    const map = prose.getByRole("navigation", { name: MAP });
    await expect(map.locator("li[data-state]")).toHaveCount(13);
    await expect(map.locator('[aria-current="page"]')).toContainText(AI_BASICS[4].question);
    await expect(map.locator(`a[href="/blog/${FOURTH_SLUG}"]`)).toContainText(AI_BASICS[3].question);
  });

  test("본문의 표와 도판 설명이 확인해 둔 값과 같다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    const says = (text: string) => expect(prose).toContainText(text);
    // 본문의 표는 리더에 싣는 표와 한 글자도 다르지 않다
    const table = prose.locator("table").first();
    expect(await table.locator("thead th").allTextContents()).toEqual([...TABLE_COLUMNS]);
    expect(await table.locator("tbody tr").evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent ?? "")))).toEqual(tableRows());
    await says("세 곳에서 2026년 12월 29일에 확인한 날짜는 이래요.");
    await says("열두 개 가운데 가장 늦은 것이 10월이라 12월 29일에서 두 달쯤 앞이고, 가장 이른 것은 3월이에요.");
    expect(modelOf("claude-fable-5-2").month).toBeLessThan(modelOf("claude-opus-5-6").month);
    await says("Claude Fable 5.2의 마감은 6월이고, 그보다 값이 낮은 Claude Opus 5.6의 마감은 10월이에요.");

    // 도판의 처음 모습과 눌렀을 때의 말
    const first = modelOf(FIRST.model);
    expect([first.name, first.month, FIRST.month, FIRST.search]).toEqual(["Gemini 4 Carbon", 3, 12, false]);
    await says("처음에는 Gemini 4 Carbon이 골라져 있고, 질문은 12월의 일을 묻고, 검색은 떨어져 있어요.");
    await says("이 모델의 학습 마감은 2026년 3월이라 1월과 2월 칸이 차 있고, 마감이 든 3월 칸은 반만 차 있어요.");
    expect(HEADLINES[kindOf(zoneOf(3, 12), false)]).toBe("마감 뒤, 검색 없음");
    expect(HEADLINES[kindOf(zoneOf(3, 12), true)]).toBe("마감 뒤, 검색 붙임");
    expect(cellsOf(FIRST.model, true).filter(({ bridged }) => bridged).map(({ month }) => month)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
    await says('"검색 붙이기"를 누르면 4월부터 12월 칸 위로 주홍 줄이 놓이고 "마감 뒤, 검색 붙임"으로 바뀌어요.');
    expect([HEADLINES[kindOf(zoneOf(3, 2), false)], HEADLINES[kindOf(zoneOf(3, 3), false)]]).toEqual(["배운 글 안쪽", "마감이 걸친 달"]);
    await says('띠에서 2월을 누르면 "배운 글 안쪽", 3월을 누르면 "마감이 걸친 달"이 돼요.');
    expect(cellsOf("claude-opus-5-6", false).filter(({ zone }) => zone === "outside").map(({ month }) => month)).toEqual([11, 12]);
    await says("모델을 Claude Opus 5.6으로 바꾸면 9월 칸까지 차고 10월 칸이 반만 차서, 마감 뒤로 남는 달은 11월과 12월 둘뿐이에요.");
    await says("그림 속의 오늘은 제가 날짜를 확인한 2026년 12월 29일에 멈춰 있어요.");
    await says("실제 모델을 불러서 물어본 결과가 아니고, AI의 답은 이 글 어디에도 없어요.");
    // 글 끝의 그림 읽는 법
    await says("그림에서 고를 수 있는 모델은 넷이에요.");
    expect(MODELS.length - PICKS.length).toBe(8);
    await says("나머지 여덟은 위 표에 있어요.");
    expect(MODELS.filter(({ day }) => day).map(cutoffLabel).filter((label, i, all) => all.indexOf(label) === i)).toEqual(["2026년 5월 18일", "2026년 6월 1일"]);
    await says("날까지 적힌 마감(5월 18일, 6월 1일)도 그 달을 걸친 달로 다뤄요.");
  });

  test("사이트맵과 RSS에 나오고, 리더에서는 도판 대신 표와 글로 읽힌다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain("AI의 답은 이 그림에 없어요");
    expect(item).toContain("마감 뒤의 일을 묻고 출처를 열어 보기");
    for (const { name, original } of MODELS) {
      expect(item).toContain(name);
      expect(item).toContain(original);
    }
    expect(item).toContain("혼자서는 닿지 못해요");
    for (const { question } of AI_BASICS) expect(item).toContain(question);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("누르지 못해도 모델의 마감 표와 네 가지 경우가 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.getByRole("button", { name: "한 달 뒤로" })).toBeHidden();
    await expect(lab.getByRole("checkbox", { name: "검색 붙이기" })).toBeHidden();
    await expect(lab.locator(".kc-cell")).toHaveCount(12);
    await expect(lab.locator(".kc-head")).toHaveText(HEADLINES["outside-alone"]);
    await expect(lab.locator("noscript table tbody tr")).toHaveCount(MODELS.length);
    await expect(lab.locator("noscript li")).toHaveCount(4);
    await expect(lab.getByText(LAB_NOTE)).toBeVisible();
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
  const marker = "한 달 앞으로";
  for (const other of ["/blog/hello-world", `/blog/${FOURTH_SLUG}`]) expect((await scriptsOf(other)).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
