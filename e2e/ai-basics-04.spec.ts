/** "AI 알고 쓰기" 넷째 글: 한 줄 요청에 칸 채우기 도판과 글 */
import { gzipSync } from "node:zlib";
import { AI_BASICS, mapRows } from "../src/lib/ai-basics";
import {
  ALL, BASE, BASE_NAME, COPY_DONE, COPY_FAILED, countsOf, explain, filledOf, JOINER, LAB_NOTE, lengthLine, missingOf, NONE, requestText, type SlotId, SLOTS, TABLE_COLUMNS, tableRows, toggle,
} from "../src/lib/ask-well";
import { MEASURED } from "../src/lib/ask-well-data";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "ai-basics-04-ask-well";
const SERIES = ["ai-basics-01-next-word", "ai-basics-02-tokens", "ai-basics-03-context-window", SLUG];
const [FIRST_SLUG, SECOND_SLUG, THIRD_SLUG] = SERIES;
const POST = `/blog/${SLUG}`;
const LAB = "한 줄 요청에 칸 채우기";
const MAP = "AI 알고 쓰기 연재 지도";
const NAMES = SLOTS.map(({ name }) => name);
/** 다섯 칸을 켜고 끈 서른두 가지 */
const EVERY: readonly (readonly SlotId[])[] = Array.from({ length: 2 ** SLOTS.length }, (_, bits) => ALL.filter((_, i) => bits & (1 << i)));

test.describe("세어 둔 요청문", () => {
  test("처음 한 줄과 다섯 칸, 서른두 가지 토큰 수가 있고 센 도구와 날짜가 적혀 있다", () => {
    expect(BASE).toBe("어머니 생신 선물 추천해 줘.");
    expect(NAMES).toEqual(["상황", "할 일", "자료", "형식", "본보기"]);
    expect([MEASURED.tool, MEASURED.encoding, MEASURED.date]).toEqual(["tiktoken 0.14.0", "o200k_base", "2026-12-29"]);
    expect(Object.keys(MEASURED.tokens)).toHaveLength(32);
    expect(EVERY).toHaveLength(32);
    expect([countsOf(NONE), countsOf(ALL)]).toEqual([{ filled: 0, chars: 16, tokens: 11 }, { filled: 5, chars: 203, tokens: 142 }]);
    // 칸마다 문장과 "비워 두면 없는 것"이 있고, 지어낸 사정만 들어 있다(이름, 주소, 전화번호가 없다)
    for (const { text, missing } of SLOTS) {
      expect(text.length).toBeGreaterThan(10);
      expect(missing.length).toBeGreaterThan(5);
      expect(text).not.toMatch(/\d{3,}|[가-힣]{2,3} ?씨|@/);
    }
  });

  test("칸을 더 켜면 요청문이 길어지고, 문장은 빈칸 하나로 이어진다", () => {
    for (const on of EVERY) {
      const text = requestText(on);
      expect(text.startsWith(BASE)).toBe(true);
      expect(text).toBe([BASE, ...filledOf(on).map((slot) => slot.text)].join(JOINER));
      expect(countsOf(on).chars).toBe([...text].length);
      for (const { id } of missingOf(on)) {
        const more = countsOf(toggle(on, id));
        expect(more.tokens).toBeGreaterThan(countsOf(on).tokens);
        expect(more.chars).toBeGreaterThan(countsOf(on).chars);
      }
    }
  });
});

test.describe("칸 계산", () => {
  test("켜고 끄기는 받은 목록을 바꾸지 않고, 누른 순서와 상관없이 칸 순서로 놓인다", () => {
    const start: readonly SlotId[] = Object.freeze(["format"] as SlotId[]);
    const added = toggle(start, "situation");
    expect(start).toEqual(["format"]);
    expect(filledOf(added).map(({ name }) => name)).toEqual(["상황", "형식"]);
    expect(requestText(added)).toBe(requestText(["situation", "format"]));
    expect(requestText(added)).toBe([BASE, SLOTS[0].text, SLOTS[3].text].join(" "));
    expect(toggle(added, "format")).toEqual(["situation"]);
    expect(toggle(toggle(NONE, "task"), "task")).toEqual([]);
    expect(requestText([...ALL].reverse())).toBe(requestText(ALL));
    expect(missingOf(added).map(({ name }) => name)).toEqual(["할 일", "자료", "본보기"]);
  });

  test("설명 문장이 요청문에 적힌 것과 없는 것만 말하고, 답이 어떻게 된다고 말하지 않는다", () => {
    expect(explain(NONE)).toBe("처음 쓴 한 줄만 있어요. 16자, 11토큰이에요. 선물을 추천해 달라는 말은 있지만 5칸이 모두 비어 있어요. 칸을 하나씩 켜 보세요.");
    expect(explain(["facts", "situation"])).toBe(`상황, 자료 칸을 채웠어요. 요청문은 ${lengthLine(countsOf(["situation", "facts"]))}이에요. 아직 적지 않은 것은 3가지예요: ${[SLOTS[1], SLOTS[3], SLOTS[4]].map(({ missing }) => missing).join(", ")}.`);
    expect(explain(ALL)).toBe("5칸을 모두 채웠어요. 요청문은 203자, 142토큰이에요. 이 그림은 요청문까지만 보여 줘요. 답이 달라지는지는 쓰는 앱에 붙여 넣어 견줘 보세요.");
    for (const on of EVERY) {
      const line = explain(on);
      expect(line).toContain(lengthLine(countsOf(on)));
      expect(line).not.toMatch(/좋아져|좋아졌|나아져|정확해/);
    }
    for (const word of ["설명하려고 지은 글", "모델에 보내 본 것이 아니고", "AI의 답은 이 그림에 없어요", "회사가 정한 공식이 아니에요", "tiktoken 0.14.0", "o200k_base", "2026년 12월 29일"]) expect(LAB_NOTE).toContain(word);
  });

  test("리더에 싣는 표가 처음 한 줄과 칸마다 한 줄이다", () => {
    expect(TABLE_COLUMNS).toHaveLength(4);
    const rows = tableRows();
    expect(rows).toHaveLength(SLOTS.length + 1);
    expect(rows[0]).toEqual([BASE_NAME, BASE, "", "16자, 11토큰"]);
    expect(rows.map((row) => row[3])).toEqual(["16자, 11토큰", "56자, 40토큰", "78자, 52토큰", "118자, 81토큰", "153자, 107토큰", "203자, 142토큰"]);
    expect(rows.at(-1)).toEqual([SLOTS[4].name, SLOTS[4].text, SLOTS[4].missing, lengthLine(countsOf(ALL))]);
  });
});

test.describe("연재 지도", () => {
  test("네 편이 공개되면 서로를 잇는다", () => {
    const published = blogs.map(({ slug }) => slug);
    expect(published).toEqual(expect.arrayContaining(SERIES));
    expect(mapRows(SLUG, published).slice(0, 4).map(({ state }) => state)).toEqual(["open", "open", "open", "here"]);
    expect(mapRows(THIRD_SLUG, published)[3]).toMatchObject({ state: "open", href: POST });
  });

  test("셋째 글의 지도와 끝 문장에서 이 글로 넘어온다", async ({ page }) => {
    await page.goto(`/blog/${THIRD_SLUG}`);
    const prose = page.locator(".lab-prose");
    await expect(prose.getByRole("navigation", { name: MAP }).locator(`a[href="${POST}"]`)).toContainText(AI_BASICS[3].question);
    await expect(prose.locator(`p a[href="${POST}"]`)).toHaveText("다음 글");
  });

  test("연재 띠에 이 글이 넷째로 나온다", async ({ page }) => {
    const out = AI_BASICS.filter(({ slug }) => blogs.some((post) => post.slug === slug));
    await page.goto(POST);
    await expect(page.getByText(`04/${String(out.length).padStart(2, "0")}`, { exact: true })).toBeVisible();
    const band = page.locator('nav[aria-labelledby="series-title"]');
    await expect(band.locator("li")).toHaveCount(out.length);
    await expect(band.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(band.locator("li").nth(3)).toContainText(blogs.find(({ slug }) => slug === SLUG)!.title);
  });
});

test.describe("한 줄 요청에 칸 채우기 도판", () => {
  test("키보드만으로 칸을 켜고 끄면 요청문이 채워지고, 켠 칸은 남는다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const status = lab.getByRole("status");
    const box = (name: string) => lab.getByRole("checkbox", { name, exact: true });
    const rows = lab.getByRole("list", { name: "요청문" }).getByRole("listitem");
    const allOn = lab.getByRole("button", { name: "모두 켜기" });
    const allOff = lab.getByRole("button", { name: "모두 끄기" });
    const shows = async (on: readonly SlotId[]) => {
      const counts = countsOf(on);
      await expect(status).toHaveText(explain(on));
      await expect(rows).toHaveCount(SLOTS.length + 1);
      await expect(rows.first()).toHaveText(`${BASE_NAME}${BASE}`);
      await expect(lab.locator(".aw-text")).toHaveText([BASE, ...filledOf(on).map(({ text }) => text)]);
      await expect(lab.locator(".aw-blank")).toHaveText(missingOf(on).map(({ missing }) => `비어 있어요. 요청문에 없는 것: ${missing}`));
      await expect(lab.locator(".aw-counts dd")).toHaveText([`${SLOTS.length}칸 가운데 ${counts.filled}칸`, `${counts.chars}자`, `${counts.tokens}토큰`]);
      for (const { id, name } of SLOTS) await expect(box(name)).toBeChecked({ checked: on.includes(id) });
    };

    // 처음에는 한 줄뿐이고 다섯 칸이 모두 꺼져 있다
    await expect(lab.getByRole("checkbox")).toHaveCount(SLOTS.length);
    await expect(allOff).toHaveAttribute("aria-disabled", "true");
    await shows(NONE);

    // 형식을 먼저, 상황을 나중에 켜도 요청문 안에서는 상황이 앞이다. 켠 칸은 다른 칸을 눌러도 남는다
    await box("형식").focus();
    await page.keyboard.press("Space");
    await shows(["format"]);
    await box("상황").focus();
    await page.keyboard.press("Space");
    await shows(["situation", "format"]);
    await expect(rows.nth(1)).toContainText(SLOTS[0].text);
    await expect(box("상황")).toBeFocused();
    // 한 번 더 누르면 그 칸만 빠진다
    await page.keyboard.press("Space");
    await shows(["format"]);

    // 모두 켜기: 다섯 칸이 다 차고, 더 눌러도 그대로다
    await allOn.focus();
    await page.keyboard.press("Enter");
    await shows(ALL);
    await expect(allOn).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    await shows(ALL);
    // 하나를 끄면 네 칸이 남는다
    await box("본보기").focus();
    await page.keyboard.press("Space");
    await shows(ALL.slice(0, 4));

    // 모두 끄기: 처음 한 줄로 돌아간다
    await allOff.focus();
    await page.keyboard.press("Enter");
    await shows(NONE);
    await expect(lab.getByText(LAB_NOTE)).toBeVisible();
    diag.assertClean("한 줄 요청에 칸 채우기 도판");
  });

  test("요청문 복사는 그때 채워져 있는 문장을 한 문단으로 건넨다", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const copy = lab.getByRole("button", { name: "요청문 복사" });
    const note = lab.locator(".aw-copy p");
    const copied = () => page.evaluate(() => navigator.clipboard.readText());
    await expect(note).toHaveText("");

    await copy.click();
    await expect(note).toHaveText(COPY_DONE);
    expect(await copied()).toBe(BASE);

    // 칸을 바꾸면 알림이 지워지고, 다시 복사하면 바뀐 요청문이 간다
    await lab.getByRole("checkbox", { name: "자료", exact: true }).check({ force: true });
    await expect(note).toHaveText("");
    await lab.getByRole("button", { name: "모두 켜기" }).click();
    await copy.click();
    await expect(note).toHaveText(COPY_DONE);
    const text = await copied();
    expect(text).toBe(requestText(ALL));
    expect(text).not.toContain("\n");
    expect([...text]).toHaveLength(countsOf(ALL).chars);
  });

  test("복사하지 못하면 직접 고르라고 알린다", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("막힘")) }, configurable: true });
    });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.getByRole("button", { name: "요청문 복사" }).click();
    await expect(lab.locator(".aw-copy p")).toHaveText(COPY_FAILED);
    // 요청문은 화면에 그대로 있다
    await expect(lab.locator(".aw-text").first()).toHaveText(BASE);
  });

  test("움직임을 줄이면 켠 줄이 바로 놓인다", async ({ page }) => {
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
            return [...el.querySelectorAll(".aw-sheet, .aw-sheet li, .aw-text, .aw-blank, .pick-chip, .stage-control, .aw-counts > div")].filter((one) => {
              const box = one.getBoundingClientRect();
              return box.left < edge.left - 1 || box.right > edge.right + 1;
            }).length;
          })).toBe(0);
        };
        await check();
        await lab.getByRole("checkbox", { name: "자료", exact: true }).check({ force: true });
        await check();
        await lab.getByRole("button", { name: "모두 켜기" }).click();
        await expect(lab.locator(".aw-blank")).toHaveCount(0);
        await check();
      });
    }
  }
});

test.describe("글", () => {
  test("제목에 편 번호가 없고, 앞 글을 안 읽은 사람을 위한 줄과 출처와 실습 상자가 있다", async ({ page }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.title).not.toMatch(/\d\s*편|^\d/);
    expect(post.tldr).toHaveLength(3);
    expect(post.date.slice(0, 10)).toBe("2026-12-29");
    // 줄인 문장도 본문만큼만 말한다: 누가 권했는지를 적고, 답이 좋아진다고 잘라 말하지 않는다
    for (const short of [post.description ?? "", ...(post.tldr ?? [])]) {
      expect(short).toMatch(/안내서|이 연재/);
      expect(short).not.toMatch(/좋아져요|좋아집니다|나와요|해결/);
    }
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const href of [
      "https://help.openai.com/en/articles/10032626-prompt-engineering-best-practices-for-chatgpt",
      "https://services.google.com/fh/files/misc/gemini_for_workspace_prompt_guide_october_2024_digital_final.pdf",
      "https://workspace.google.com/resources/ai/writing-effective-prompts/",
      "https://services.google.com/fh/files/misc/quick_start_guide_to_google_ai_at_work_08_2026.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
      "https://developers.openai.com/api/docs/guides/reasoning-best-practices",
      "https://arxiv.org/abs/2205.11916",
      "https://arxiv.org/abs/2311.10054",
      "https://arxiv.org/abs/2402.14531",
    ]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    // 근거를 찾지 못한 말, 해 보지 않은 일, 한 회사의 말을 넓힌 말, 지어낸 답을 쓰지 않는다
    for (const banned of ["흔한 오해", "짐작하기 쉬", "헷갈리기 쉬", "해 보니", "보내 보니", "어느 AI든", "모든 AI", "결론부터", "한 줄 요약", "제 판단", "제 생각", "—", "₩", "$", "무조건", "AI의 답:", "좋아진 답"]) await expect(prose).not.toContainText(banned);
    await expect(prose).toContainText("앞 글을 안 읽었다면 이것만");
    await expect(prose.locator(`li a[href="/blog/${THIRD_SLUG}"]:not(.basics-stop)`)).toHaveText("앞 글");
    await expect(prose.locator(`li a[href="/blog/${FIRST_SLUG}"]:not(.basics-stop)`)).toHaveText("첫 글");
    await expect(prose.locator(`li a[href="/blog/${SECOND_SLUG}"]:not(.basics-stop)`)).toHaveText("둘째 글");
    // 개발자용 문서와 앱 사이의 선, 요청문이 지은 글이라는 것, 프롬프트 엔지니어링의 뜻풀이
    await expect(prose).toContainText("Anthropic의 문서는 개발자용 안내서의 말이고, Claude 앱에서 채팅할 때도 같은지는 그 문서에 적혀 있지 않아요.");
    await expect(prose).toContainText("요청문은 제가 설명하려고 지은 글이고, 모델에 보내 본 것이 아니에요.");
    await expect(prose).toContainText("언어 모델의 답을 잘 이끌도록 입력을 설계하고 다듬는 일");
    await expect(prose).toContainText("네 칸은 회사가 정한 공식이 아니에요.");

    const tryIt = prose.getByRole("complementary", { name: "3분 실습: 한 줄 요청과 칸을 채운 요청 견줘 보기" });
    await expect(tryIt).toContainText(BASE);
    await expect(tryIt).toContainText("개인 정보를 넣지 마세요");
    await expect(tryIt).toContainText("직접 돌려 본 결과는 아니에요");
    await expect(tryIt).toContainText("정말 달라지는지 견줘 보세요");
    await expect(tryIt.locator("ol > li")).toHaveCount(5);

    const map = prose.getByRole("navigation", { name: MAP });
    await expect(map.locator("li[data-state]")).toHaveCount(13);
    await expect(map.locator('[aria-current="page"]')).toContainText(AI_BASICS[3].question);
    await expect(map.locator(`a[href="/blog/${THIRD_SLUG}"]`)).toContainText(AI_BASICS[2].question);
  });

  test("본문이 도판에 대해 하는 말이 계산한 값과 같다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    const says = (text: string) => expect(prose).toContainText(text);
    const none = countsOf(NONE);
    const all = countsOf(ALL);
    expect(SLOTS).toHaveLength(5);
    await says("채울 칸은 다섯 개예요.");
    await says("칸 이름을 누르면 그 칸의 문장이 요청문에 들어가고, 한 번 더 누르면 빠져요. 켜 둔 칸은 다른 칸을 눌러도 그대로 남아요.");
    await says(`처음에는 "${BASE}" 한 줄만 있어요. ${none.chars}자, ${none.tokens}토큰이에요.`);
    await says(`어느 순서로 눌러도 요청문 안에서는 ${NAMES.join(", ")} 순서로 놓여요.`);
    await says(`"모두 켜기"를 누르면 다섯 칸이 다 차고 요청문은 ${all.chars}자, ${all.tokens}토큰이 돼요.`);
    await says('"모두 끄기"를 누르면 처음 한 줄로 돌아가요.');
    await says('"요청문 복사"는 그때 쪽지에 채워져 있는 문장을 한 문단으로 이어서 복사해요.');
    // 글이 풀어 적은 칸의 내용이 실제 문장에 있다
    expect(SLOTS[0].text).toMatch(/올해 칠순.*무릎이 안 좋/);
    expect(SLOTS[1].text).toContain("세 가지만");
    expect(SLOTS[2].text).toMatch(/예산.*작년에.*안마기/);
    expect(SLOTS[3].text).toMatch(/표로.*칸은/);
    expect(SLOTS[4].text).toContain("한 줄로");
    await says('"상황"을 켜면 어머니가 올해 칠순이고 무릎이 안 좋다는 문장이 들어가고, "자료"를 켜면 예산과 작년에 드린 선물이 들어가요.');
    await says('그림의 "할 일" 칸이 "세 가지만"이라고 수를 정하고, "형식" 칸이 표와 칸 이름을 정하는 것이 이런 제약이에요.');

    // 길이: 다 채운 요청문은 앞 글 표에서 가장 작은 창의 1퍼센트가 안 된다
    await says(`다섯 칸을 다 채운 요청문이 ${all.tokens}토큰이에요.`);
    expect(all.tokens / 27_000).toBeLessThan(0.01);
    await says("가장 작은 창이 27K, 곧 2만 7천 토큰이었으니 그 1퍼센트가 안 돼요.");

    // 글 끝의 세는 법
    expect(Object.keys(MEASURED.tokens)).toHaveLength(32);
    await says("서른두 가지 요청문을 하나씩 셌어요.");
    await says(`칸을 하나만 켰을 때의 요청문은 ${SLOTS.map(({ id, name }) => `${name} ${countsOf([id]).tokens}토큰`).join(", ")}이에요. 처음 한 줄의 ${none.tokens}토큰이 들어 있는 숫자예요.`);
    expect(JOINER).toBe(" ");
    await says("문장과 문장 사이에는 빈칸을 하나 넣었어요.");

    // 실습의 다섯 가지는 다섯 칸이 정한 것이다
    await says("선물이 세 가지인지, 예산을 넘지 않는지, 안마기가 빠졌는지, 표로 왔는지, 까닭이 한 줄인지요.");
  });

  test("칸을 견준 표가 다섯 줄이고, 논문의 숫자가 조건과 함께 적혀 있다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    const rows = prose.locator("table").first().locator("tbody tr");
    await expect(rows).toHaveCount(SLOTS.length);
    expect(await rows.evaluateAll((trs) => trs.map((tr) => tr.querySelector("td")?.textContent))).toEqual(NAMES);
    await expect(prose).toContainText("표의 짝은 제가 맞춰 본 것이고, Google이 이렇게 짝지은 것은 아니에요.");
    for (const line of [
      "17.7%에서 78.7%로, GSM8K는 10.4%에서 40.7%로 올랐다고 해요. text-davinci-002라는 2022년의 모델에서 나온 숫자예요.",
      "가중치가 공개된 모델 네 계열에 객관식 사실 문제 2,410개(MMLU라는 문제 묶음에서 뽑은 것)를 풀게 했어요.",
      "초록이 든 언어는 셋이고 한국어는 없어요.",
      "평균 21낱말쯤인데 사람들이 시도하는 요청문은 보통 9낱말이 안 된다는 것이에요.",
      "Google이 자기 사용자에게서 배웠다고 2024년 10월판에 적은 것이에요.",
      "그래서 이 글에서는 권하지 않아요.",
      "논문 넷은 초록을 읽었고, 역할 논문만 본문의 한계 절을 더 읽었어요.",
    ]) await expect(prose).toContainText(line);
  });

  test("사이트맵과 RSS에 나오고, 리더에서는 도판 대신 표로 읽힌다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain("AI의 답은 이 그림에 없어요");
    expect(item).toContain("203자, 142토큰");
    expect(item).toContain("한 줄 요청과 칸을 채운 요청 견줘 보기");
    expect(item).toContain(BASE);
    for (const { missing } of SLOTS) expect(item).toContain(missing);
    for (const { question } of AI_BASICS) expect(item).toContain(question);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("누르지 못해도 칸마다 붙는 문장이 표로 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.getByRole("button", { name: "모두 켜기" })).toBeHidden();
    await expect(lab.getByRole("button", { name: "요청문 복사" })).toBeHidden();
    await expect(lab.locator("noscript table tbody tr")).toHaveCount(SLOTS.length + 1);
    await expect(lab.locator("noscript table")).toContainText(SLOTS[4].text);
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
  const marker = "요청문 복사";
  for (const other of ["/blog/hello-world", `/blog/${THIRD_SLUG}`]) expect((await scriptsOf(other)).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
