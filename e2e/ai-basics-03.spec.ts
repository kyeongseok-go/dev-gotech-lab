/** "AI 알고 쓰기" 셋째 글: 대화가 쌓이는 창 도판과 글 */
import { gzipSync } from "node:zlib";
import { AI_BASICS, mapRows } from "../src/lib/ai-basics";
import {
  type Block, explain, gaugeLine, isFresh, LAB_NOTE, LAST_TURN, LIMITS, type Mode, MODES, MY_LINES, NAME, outcomeLines, type Size, SIZES, sum, TABLE_COLUMNS, tableRows, viewAt,
} from "../src/lib/context-window";
import { MEASURED } from "../src/lib/context-window-data";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "ai-basics-03-context-window";
const FIRST_SLUG = "ai-basics-01-next-word";
const SECOND_SLUG = "ai-basics-02-tokens";
const POST = `/blog/${SLUG}`;
const LAB = "대화가 쌓이는 창";
const MAP = "AI 알고 쓰기 연재 지도";
const ALL_SETTINGS: readonly (readonly [Size, Mode])[] = [["small", "push"], ["small", "note"], ["large", "push"], ["large", "note"]];
const ids = (blocks: readonly Block[]) => blocks.map(({ id }) => id);
const turns = Array.from({ length: LAST_TURN }, (_, i) => i + 1);

/** 글의 개요(OUTLINE-03.md)에 적은 실측 표: 차례마다 내 말과 AI의 답의 토큰 수 */
const DESIGN_TOKENS = [[19, 21], [16, 28], [8, 29], [11, 25], [10, 28], [12]];

test.describe("세어 둔 대화", () => {
  test("개요에 적은 실측 표와 토큰 수가 같고, 센 도구와 날짜가 적혀 있다", () => {
    expect(MEASURED.turns.map((turn) => ("ai" in turn ? [turn.me.tokens, turn.ai.tokens] : [turn.me.tokens]))).toEqual(DESIGN_TOKENS);
    expect([MEASURED.answerSeen.tokens, MEASURED.answerUnseen.tokens]).toEqual([5, 22]);
    expect(MEASURED.notes.map(({ tokens }) => tokens)).toEqual([17, 26, 32]);
    expect(MEASURED.answerSeen.text).toBe(`${NAME}예요.`);
    expect([MEASURED.tool, MEASURED.encoding, MEASURED.date]).toEqual(["tiktoken 0.14.0", "o200k_base", "2026-12-29"]);
    expect(LAST_TURN).toBe(6);
    // 이름은 처음 세 블록에만 나오고, 마지막 물음은 이름을 말하지 않는다
    const spoken = MEASURED.turns.flatMap((turn) => ("ai" in turn ? [turn.me.text, turn.ai.text] : [turn.me.text]));
    expect(spoken.map((text) => text.includes(NAME))).toEqual([true, true, true, ...Array(8).fill(false)]);
    // 쪽지는 접을 때마다 길어지고 이름을 지킨다. 자잘한 것은 빠져 있다
    for (const { text } of MEASURED.notes) {
      expect(text).toContain(NAME);
      expect(text).not.toMatch(/한강공원|배변 봉투/);
    }
  });
});

test.describe("창 계산", () => {
  test("큰 창에서는 아무것도 나가지 않고, 차례마다 그때까지의 대화를 모두 읽는다", () => {
    const reads = turns.map((turn) => viewAt(turn, "large", "push").read);
    expect(reads).toEqual([19, 56, 92, 132, 167, 207]);
    const last = viewAt(LAST_TURN, "large", "push");
    expect(last.readTotal).toBe(673);
    expect(last.readTotal).toBe(reads.reduce((total, read) => total + read, 0));
    expect(last.readTotal / last.read).toBeGreaterThan(3);
    expect(last.blocks).toHaveLength(12);
    expect(last.gone).toEqual([]);
    expect(last.nameIn).toBe("blocks");
    expect(last.blocks.at(-1)).toEqual({ id: "ai-6", who: "ai", ...MEASURED.answerSeen });
    // 큰 창에서는 넘치지 않으니 고른 방식이 달라도 같다
    for (const turn of turns) expect(viewAt(turn, "large", "note")).toEqual(viewAt(turn, "large", "push"));
  });

  test("작은 창에서 밀어내면 가장 오래된 블록부터 나가고, 여섯 번째에는 이름이 창에 없다", () => {
    const views = turns.map((turn) => viewAt(turn, "small", "push"));
    expect(views.map(({ read }) => read)).toEqual([19, 56, 92, 132, 148, 123]);
    expect(views.map(({ blocks }) => sum(blocks))).toEqual([40, 84, 121, 138, 139, 145]);
    // 네 번째 답이 붙으면 157 이 되어 첫 블록이, 다섯 번째 답 뒤에는 두 블록이, 여섯 번째 말을 넣을 때 한 블록이 나간다
    expect(views[3].read + MEASURED.turns[3].ai!.tokens).toBe(157);
    expect(views.map(({ leftBefore, leftAfter }) => [ids(leftBefore), ids(leftAfter)])).toEqual([
      [[], []], [[], []], [[], []], [[], ["me-1"]], [[], ["ai-1", "me-2"]], [["ai-2"], []],
    ]);
    const last = views[5];
    expect(ids(last.gone)).toEqual(["me-1", "ai-1", "me-2", "ai-2"]);
    expect(last.blocks.some(({ text }) => text.includes(NAME))).toBe(false);
    expect(last.nameIn).toBeNull();
    expect(last.blocks.at(-1)).toEqual({ id: "ai-6", who: "ai", ...MEASURED.answerUnseen });
    expect(last.readTotal).toBe(570);
  });

  test("작은 창에서 줄여 적으면 오래된 물음과 답이 한 쌍씩 쪽지로 접히고, 이름은 쪽지에 남는다", () => {
    const views = turns.map((turn) => viewAt(turn, "small", "note"));
    expect(views.map(({ read }) => read)).toEqual([19, 56, 92, 132, 144, 149]);
    expect(views.map(({ blocks }) => sum(blocks))).toEqual([40, 84, 121, 134, 137, 123]);
    expect(views.map(({ folded }) => folded)).toEqual([0, 0, 0, 1, 2, 3]);
    expect(views.map(({ leftAfter }) => ids(leftAfter))).toEqual([[], [], [], ["me-1", "ai-1"], ["me-2", "ai-2"], ["me-3", "ai-3"]]);
    for (const { leftBefore } of views) expect(leftBefore).toEqual([]);
    const last = views[5];
    expect(last.nameIn).toBe("note");
    expect(ids(last.blocks)).toEqual(["note-3", "me-4", "ai-4", "me-5", "ai-5", "me-6", "ai-6"]);
    expect(last.blocks[0]).toEqual({ id: "note-3", who: "note", ...MEASURED.notes[2] });
    expect(last.blocks.at(-1)!.text).toBe(MEASURED.answerSeen.text);
    expect(last.readTotal).toBe(592);
  });

  test("어느 설정에서도 창은 넘치지 않고, 한 말은 창 안이나 창 밖 어느 한 곳에 있다", () => {
    for (const [size, mode] of ALL_SETTINGS) {
      for (const turn of [0, ...turns]) {
        const view = viewAt(turn, size, mode);
        expect(sum(view.blocks)).toBeLessThanOrEqual(LIMITS[size]);
        expect(view.read).toBeLessThanOrEqual(LIMITS[size]);
        const spoken = [...view.gone, ...view.blocks.filter(({ who }) => who !== "note")];
        expect(ids(spoken)).toEqual(Array.from({ length: turn }, (_, i) => [`me-${i + 1}`, `ai-${i + 1}`]).flat());
        expect(view.blocks.filter(({ who }) => who === "note")).toHaveLength(view.folded > 0 ? 1 : 0);
        // 같은 것을 다시 계산해도 같다(앞의 계산이 뒤의 계산을 바꾸지 않는다)
        expect(viewAt(turn, size, mode)).toEqual(view);
      }
    }
    const empty = viewAt(0, "small", "push");
    expect([empty.blocks, empty.gone, empty.read, empty.readTotal]).toEqual([[], [], 0, 0]);
    for (const bad of [-1, 7, 1.5]) expect(() => viewAt(bad, "small", "push")).toThrow(/없는 차례/);
  });

  test("이번 차례에 들어온 블록만 새것으로 친다", () => {
    const fourth = viewAt(4, "small", "note");
    expect(fourth.blocks.filter((block) => isFresh(fourth, block)).map(({ id }) => id)).toEqual(["note-1", "me-4", "ai-4"]);
    const third = viewAt(3, "small", "push");
    expect(third.blocks.filter((block) => isFresh(third, block)).map(({ id }) => id)).toEqual(["me-3", "ai-3"]);
  });

  test("설명 문장이 계산한 숫자만 말한다", () => {
    expect(explain(viewAt(0, "small", "push"), "push")).toContain("창이 비어 있어요.");
    expect(explain(viewAt(1, "small", "push"), "push")).toBe("첫 번째 말을 보냈어요. AI는 창에 든 19토큰을 읽고 답했어요.");
    expect(explain(viewAt(4, "small", "push"), "push")).toBe("네 번째 말을 보냈어요. AI는 창에 든 132토큰을 처음부터 다시 읽고 답했어요. 답이 붙자 창이 150토큰을 넘어서 가장 오래된 블록 1개가 창 밖으로 나갔어요.");
    expect(explain(viewAt(6, "small", "push"), "push")).toBe("여섯 번째 말을 보냈어요. 창이 150토큰을 넘어서 가장 오래된 블록 1개가 창 밖으로 나갔어요. AI는 창에 남은 123토큰을 처음부터 읽고 답했어요. \"보리\"가 든 블록 3개가 모두 창 밖에 있어서 AI는 이름을 보지 못해요.");
    expect(explain(viewAt(4, "small", "note"), "note")).toMatch(/가장 오래된 질문과 답 1쌍을 쪽지로 줄여 적었어요\.$/);
    expect(explain(viewAt(6, "small", "note"), "note")).toContain("이름이 쪽지에 남아 있어서 AI는 이름을 답해요.");
    expect(explain(viewAt(6, "large", "push"), "push")).toBe("여섯 번째 말을 보냈어요. AI는 창에 든 207토큰을 처음부터 다시 읽고 답했어요. \"보리\"가 든 블록이 창에 남아 있어서 AI는 이름을 답해요.");
    expect(gaugeLine(viewAt(6, "small", "push"))).toBe("150토큰 가운데 145토큰");
  });

  test("리더에 싣는 표가 차례마다 한 줄이고 설정마다 끝이 적혀 있다", () => {
    expect(TABLE_COLUMNS).toHaveLength(5);
    expect(tableRows()).toHaveLength(LAST_TURN);
    expect(tableRows()[5]).toEqual(["6", MY_LINES[5], "207토큰", "123토큰", "149토큰"]);
    expect(outcomeLines()).toEqual([
      `큰 창(300): 여섯 번 동안 읽은 양은 모두 673토큰이고, 마지막 물음에 "${MEASURED.answerSeen.text}"라고 답해요.`,
      `작은 창(150), 밀어내기: 여섯 번 동안 읽은 양은 모두 570토큰이고, 마지막 물음에 "${MEASURED.answerUnseen.text}"라고 답해요.`,
      `작은 창(150), 줄여 적기: 여섯 번 동안 읽은 양은 모두 592토큰이고, 마지막 물음에 "${MEASURED.answerSeen.text}"라고 답해요.`,
    ]);
  });
});

test.describe("연재 지도", () => {
  test("세 편이 공개되면 서로를 잇는다", () => {
    const published = blogs.map(({ slug }) => slug);
    expect(published).toEqual(expect.arrayContaining([FIRST_SLUG, SECOND_SLUG, SLUG]));
    expect(mapRows(SLUG, published).slice(0, 3).map(({ state }) => state)).toEqual(["open", "open", "here"]);
    expect(mapRows(SECOND_SLUG, published)[2]).toMatchObject({ state: "open", href: POST });
  });

  test("둘째 글의 지도와 끝 문장에서 이 글로 넘어온다", async ({ page }) => {
    await page.goto(`/blog/${SECOND_SLUG}`);
    const prose = page.locator(".lab-prose");
    await expect(prose.getByRole("navigation", { name: MAP }).locator(`a[href="${POST}"]`)).toContainText(AI_BASICS[2].question);
    await expect(prose.locator(`p a[href="${POST}"]`)).toHaveText("다음 글");
  });

  test("연재 띠에 이 글이 셋째로 나온다", async ({ page }) => {
    const out = AI_BASICS.filter(({ slug }) => blogs.some((post) => post.slug === slug));
    await page.goto(POST);
    await expect(page.getByText(`03/${String(out.length).padStart(2, "0")}`, { exact: true })).toBeVisible();
    const band = page.locator('nav[aria-labelledby="series-title"]');
    await expect(band.locator("li")).toHaveCount(out.length);
    await expect(band.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(band.locator("li").nth(2)).toContainText(blogs.find(({ slug }) => slug === SLUG)!.title);
  });
});

test.describe("대화가 쌓이는 창 도판", () => {
  test("키보드만으로 여섯 번 보내고, 설정을 바꾸면 그 자리에서 다시 계산된다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const status = lab.getByRole("status");
    const more = lab.getByRole("button", { name: "한마디 더" });
    const restart = lab.getByRole("button", { name: "처음부터" });
    const inside = lab.locator(".cw-block");
    const outside = lab.getByRole("list", { name: "창 밖으로 나간 말" }).getByRole("listitem");
    const stats = lab.locator(".cw-stats dd");
    const shows = async (turn: number, size: Size, mode: Mode) => {
      const view = viewAt(turn, size, mode);
      await expect(status).toHaveText(explain(view, mode));
      await expect(inside).toHaveCount(view.blocks.length);
      await expect(lab.locator(".cw-text")).toHaveText(view.blocks.map(({ text }) => text));
      await expect(outside).toHaveCount(view.gone.length);
      await expect(stats).toHaveText([`${turn}번`, `${view.read}토큰`, `${view.readTotal}토큰`]);
      await expect(lab.locator(".cw-gauge")).toContainText(gaugeLine(view));
      await expect(lab.locator(".cw-answer")).toContainText(view.blocks.filter(({ who }) => who === "ai").at(-1)?.text ?? "아직 없어요");
    };

    // 처음에는 밀어내기, 작은 창, 빈 창
    await expect(lab.getByRole("radio", { name: MODES[0].name })).toBeChecked();
    await expect(lab.getByRole("radio", { name: SIZES[0].name })).toBeChecked();
    await expect(restart).toHaveAttribute("aria-disabled", "true");
    await shows(0, "small", "push");

    await more.focus();
    for (const turn of turns) {
      await page.keyboard.press(turn % 2 ? "Enter" : "Space");
      await shows(turn, "small", "push");
      // 누른 단추에 초점이 남아 이어서 누를 수 있다
      await expect(more).toBeFocused();
    }
    await expect(inside.last()).toContainText(MEASURED.answerUnseen.text);
    await expect(outside.first()).toContainText(MY_LINES[0]);
    // 여섯 번이 끝이다. 더 눌러도 그대로다
    await expect(more).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    await shows(LAST_TURN, "small", "push");

    // 창 크기를 화살표로 바꾸면 여섯 번째 그대로 다시 계산된다
    await lab.getByRole("radio", { name: SIZES[0].name }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: SIZES[1].name })).toBeChecked();
    await shows(LAST_TURN, "large", "push");
    await expect(inside.last()).toContainText(MEASURED.answerSeen.text);

    // 줄여 적기와 작은 창: 맨 위에 쪽지가 있고 이름을 답한다. 고른 것은 남아 있다
    await lab.getByRole("radio", { name: MODES[0].name }).focus();
    await page.keyboard.press("ArrowRight");
    await lab.getByRole("radio", { name: SIZES[1].name }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(lab.getByRole("radio", { name: MODES[1].name })).toBeChecked();
    await shows(LAST_TURN, "small", "note");
    await expect(inside.first()).toHaveAttribute("data-who", "note");
    await expect(inside.first()).toContainText(MEASURED.notes[2].text);
    await expect(inside.last()).toContainText(MEASURED.answerSeen.text);

    // 처음부터: 차례만 돌아가고 고른 설정은 그대로다
    await restart.focus();
    await page.keyboard.press("Enter");
    await shows(0, "small", "note");
    await expect(lab.getByRole("radio", { name: MODES[1].name })).toBeChecked();
    await more.click();
    await shows(1, "small", "note");
    diag.assertClean("대화가 쌓이는 창 도판");
  });

  test("블록의 높이가 토큰 수를 따르고 창틀의 높이가 창 크기를 따른다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const heights = () => lab.locator(".cw-block").evaluateAll((blocks) => blocks.map((block) => block.getBoundingClientRect().height));
    const frameInner = () => lab.locator(".cw-frame").evaluate((frame) => frame.clientHeight);
    for (let i = 0; i < 3; i++) await lab.getByRole("button", { name: "한마디 더" }).click();
    const view = viewAt(3, "small", "push");
    const unit = (await frameInner()) / LIMITS.small;
    expect(unit).toBeGreaterThan(2);
    for (const [i, height] of (await heights()).entries()) expect(Math.abs(height - view.blocks[i].tokens * unit)).toBeLessThan(0.6);
    // 큰 창은 같은 자로 두 배 높다
    await lab.getByRole("radio", { name: SIZES[1].name }).check({ force: true });
    expect(Math.abs((await frameInner()) - LIMITS.large * unit)).toBeLessThan(1);
    await expect(lab.getByText(LAB_NOTE)).toBeVisible();
    for (const word of ["tiktoken 0.14.0", "o200k_base", "2026년 12월 29일", "설명하려고 지은 글"]) expect(LAB_NOTE).toContain(word);
  });

  test("움직임을 줄이면 블록이 바로 놓인다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: LAB });
      await lab.scrollIntoViewIfNeeded();
      return lab.evaluate(async (el) => {
        [...el.querySelectorAll("button")].find((b) => b.textContent === "한마디 더")?.click();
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
            return [...el.querySelectorAll(".cw-block, .cw-gone li, .pick-chip, .stage-control, .cw-frame")].filter((one) => {
              const box = one.getBoundingClientRect();
              return box.left < edge.left - 1 || box.right > edge.right + 1;
            }).length;
          })).toBe(0);
        };
        await check();
        for (let i = 0; i < LAST_TURN; i++) await lab.getByRole("button", { name: "한마디 더" }).click();
        await expect(lab.locator(".cw-gone li")).toHaveCount(4);
        await check();
        // 쪽지가 있는 창과 가장 큰 창에서도 넘치지 않는다
        await lab.getByRole("radio", { name: MODES[1].name }).check({ force: true });
        await check();
        await lab.getByRole("radio", { name: SIZES[1].name }).check({ force: true });
        await check();
      });
    }
  }
});

test.describe("글", () => {
  test("제목에 편 번호가 없고, 앞 글을 안 읽은 사람을 위한 두 줄과 출처와 실습 상자가 있다", async ({ page }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.title).not.toMatch(/\d\s*편|^\d/);
    expect(post.tldr).toHaveLength(3);
    expect(post.date.slice(0, 10)).toBe("2026-12-29");
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const href of [
      "https://platform.claude.com/docs/en/build-with-claude/context-windows",
      "https://chatgpt.com/pricing",
      "https://developers.openai.com/api/docs/guides/conversation-state",
      "https://support.google.com/gemini/answer/16275805?hl=en",
      "https://aistudio.google.com/docs/long-context",
      "https://claude.com/pricing",
      "https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work",
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices",
      "https://arxiv.org/abs/2307.03172",
      "https://help.openai.com/en/articles/8590148-memory-in-chatgpt",
      "https://www.frontiersin.org/journals/computer-science/articles/10.3389/fcomp.2026.1915035/full",
    ]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    // 근거를 찾지 못한 말, 해 보지 않은 일, 한 회사의 말을 넓힌 말, 이 편에서 다루지 않기로 한 값을 쓰지 않는다
    for (const banned of ["흔한 오해", "짐작하기 쉬", "해 보니", "어느 AI든", "모든 AI", "결론부터", "한 줄 요약", "제 판단", "제 생각", "—", "₩", "$"]) await expect(prose).not.toContainText(banned);
    await expect(prose).toContainText("앞 글을 안 읽었다면 이것만");
    await expect(prose.locator(`li a[href="/blog/${SECOND_SLUG}"]:not(.basics-stop)`)).toHaveText("앞 글");
    await expect(prose.locator(`li a[href="/blog/${FIRST_SLUG}"]:not(.basics-stop)`)).toHaveText("첫 글");
    const tryIt = prose.getByRole("complementary", { name: "3분 실습: 새 대화는 정말 아무것도 모를까" });
    await expect(tryIt).toContainText(`내 강아지 이름은 ${NAME}야.`);
    await expect(tryIt).toContainText("직접 돌려 본 결과는 아니에요");

    const map = prose.getByRole("navigation", { name: MAP });
    await expect(map.locator("li[data-state]")).toHaveCount(13);
    await expect(map.locator('[aria-current="page"]')).toContainText(AI_BASICS[2].question);
    await expect(map.locator(`a[href="/blog/${SECOND_SLUG}"]`)).toContainText(AI_BASICS[1].question);
  });

  test("본문이 도판에 대해 하는 말이 계산한 값과 같다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    const says = (text: string) => expect(prose).toContainText(text);
    // 처음 설정은 밀어내기와 작은 창이고, 여섯 번까지 누를 수 있다
    await says("처음 설정(밀어내기, 작은 창) 그대로 여섯 번 눌러 보세요.");
    await says("여섯 번까지 누를 수 있어요.");
    const push = turns.map((turn) => viewAt(turn, "small", "push"));
    await says(`네 번째 답이 붙으면 창에 든 것이 ${push[3].read + MEASURED.turns[3].ai!.tokens}토큰이 되어 ${LIMITS.small}을 넘고, 맨 처음 한 말 "${MY_LINES[0]}"가 창 밖으로 나가요.`);
    expect([push[3].leftAfter.length, push[4].leftAfter.length, push[5].leftBefore.length]).toEqual([1, 2, 1]);
    await says(`다섯 번째에 두 블록이 더 나가고, 여섯 번째 말 "${MY_LINES[5]}"를 넣는 순간 한 블록이 더 나가요.`);
    expect(push[5].gone.filter(({ text }) => text.includes(NAME))).toHaveLength(3);
    await says(`"${NAME}"가 들어 있던 블록 세 개는 모두 창 밖에 있어요. AI는 창에 남은 ${push[5].read}토큰만 읽고`);
    expect(push[5].blocks.at(-1)!.text).toContain("보이지 않아요");

    // 큰 창: 차례마다 읽은 양과 그 합
    const large = turns.map((turn) => viewAt(turn, "large", "push"));
    await says(`"창 크기"를 "${SIZES[1].name}"으로 바꾼 다음 "처음부터"를 누르고 다시 여섯 번 눌러 보세요.`);
    await says(`"이번에 읽은 양"이 ${large.map(({ read }) => read).join(", ")}토큰으로 늘어요.`);
    await says(`모두 ${large[5].read}토큰인데, "지금까지 읽은 양을 다 더하면"은 ${large[5].readTotal}토큰이에요. 대화 길이의 세 배가 넘어요.`);
    expect(large.every(({ gone }) => gone.length === 0)).toBe(true);

    // 줄여 적기: 여섯 번째까지 간 창 맨 위의 쪽지와 답
    const note = viewAt(LAST_TURN, "small", "note");
    await says(`"창이 차면"을 "${MODES[1].name}"로, "창 크기"를 "${SIZES[0].name}"으로 바꿔 보세요.`);
    await says(`"${note.blocks[0].text}" 쪽지는 접을 때마다 새로 적히는데 이름은 늘 남아 있어서, AI는 "${note.blocks.at(-1)!.text}"라고 답해요.`);
    expect(note.blocks[0].who).toBe("note");
    await says("그 쪽지에는 한강공원도, 물과 배변 봉투를 챙기라는 말도 없어요.");
    expect(MEASURED.turns[1].ai!.text).toMatch(/한강공원.*물과 배변 봉투를 챙기세요/);

    // 글 끝의 세는 법
    await says(`밀어내기일 때 ${push[5].readTotal}토큰, 줄여 적기일 때 ${note.readTotal}토큰이에요.`);
    await says(`큰 창의 ${large[5].readTotal}토큰보다 적어요.`);
    await says("내가 한 말 여섯, AI의 답 일곱(마지막 답은 두 가지), 쪽지 세 장");
    expect([MY_LINES.length, MEASURED.turns.filter((turn) => "ai" in turn).length + 2, MEASURED.notes.length]).toEqual([6, 7, 3]);
    await says(`창 크기 ${LIMITS.small}과 ${LIMITS.large}은 화면에 담으려고 제가 정한 것이에요.`);
  });

  test("창 크기 표가 일곱 줄이고 본 날짜가 적혀 있다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    await expect(prose).toContainText("아래는 2026년 12월 29일에 각 회사 페이지에서 본 숫자예요.");
    const rows = prose.locator("table").first().locator("tbody tr");
    await expect(rows).toHaveCount(7);
    const cells = await rows.evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll("td")].slice(0, 3).map((td) => td.textContent)));
    expect(cells).toEqual([
      ["ChatGPT (GPT Instant)", "Free", "27K"],
      ["ChatGPT (GPT Instant)", "Go, Plus", "54K"],
      ["ChatGPT (GPT Instant)", "Pro", "128K"],
      ["Gemini", "요금제 없이", "32k"],
      ["Gemini", "AI Plus", "128k"],
      ["Gemini", "AI Pro, AI Ultra", "100만"],
      ["Claude", "Free, Pro, Max, Ultra", "최대 100만, 모델에 따라 다름"],
    ]);
  });

  test("사이트맵과 RSS에 나오고, 리더에서는 도판 대신 표로 읽힌다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain(LAB_NOTE);
    expect(item).toContain("여섯 번 동안 읽은 양은 모두 673토큰");
    expect(item).toContain("새 대화는 정말 아무것도 모를까");
    for (const line of MY_LINES) expect(item).toContain(line);
    for (const { question } of AI_BASICS) expect(item).toContain(question);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("누르지 못해도 차례마다 읽는 양이 표로 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.getByRole("button", { name: "한마디 더" })).toBeHidden();
    await expect(lab.locator("noscript table tbody tr")).toHaveCount(LAST_TURN);
    await expect(lab.locator("noscript li")).toHaveText(outcomeLines());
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
  const marker = "한마디 더";
  for (const other of ["/blog/hello-world", `/blog/${SECOND_SLUG}`]) expect((await scriptsOf(other)).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
