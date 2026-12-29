/** "AI 알고 쓰기" 둘째 글: 토큰으로 쪼개 보기 도판과 글 */
import { gzipSync } from "node:zlib";
import { AI_BASICS, mapRows } from "../src/lib/ai-basics";
import {
  BAR_MAX, chipsOf, countLine, DEFAULT_ID, explain, LAB_NOTE, type Measured, pieceWords, SAMPLES, sampleById, splitChars, splitNote, tableRows,
} from "../src/lib/token-split";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "ai-basics-02-tokens";
const FIRST_SLUG = "ai-basics-01-next-word";
const POST = `/blog/${SLUG}`;
const LAB = "문장을 토큰으로 쪼개 보기";
const MAP = "AI 알고 쓰기 연재 지도";

/** 글의 개요(OUTLINE-02.md)에 적은 실측 표. "글자 / 토큰 / 토막"이고 ·는 토막 앞에 붙은 띄어쓰기다 */
const DESIGN_TABLE: Record<string, string> = {
  "안녕하세요": "5 / 2 / 안 | 녕하세요",
  "Hello": "5 / 1 / Hello",
  "감사합니다": "5 / 3 / 감 | 사 | 합니다",
  "오늘 저녁에 뭐 먹을까?": "13 / 9 / 오늘 | ·저 | 녁 | 에 | ·뭐 | ·먹 | 을 | 까 | ?",
  "What should we eat for dinner tonight?": "38 / 8 / What | ·should | ·we | ·eat | ·for | ·dinner | ·tonight | ?",
  "대한민국의 수도는 서울입니다.": "16 / 8 / 대한 | 민국 | 의 | ·수도 | 는 | ·서울 | 입니다 | .",
  "The capital of South Korea is Seoul.": "36 / 8 / The | ·capital | ·of | ·South | ·Korea | ·is | ·Seoul | .",
  "엘리베이터 점검 안내문을 써 주세요.": "20 / 13 / 엘 | 리 | 베 | 이터 | ·점 | 검 | ·안내 | 문 | 을 | ·(써의 앞쪽) | (써의 뒤쪽) | ·주세요 | .",
  "Please write an elevator inspection notice.": "43 / 7 / Please | ·write | ·an | ·elevator | ·inspection | ·notice | .",
  "서울에서 부산까지 KTX로 얼마나 걸려?": "22 / 11 / 서울 | 에서 | ·부산 | 까지 | ·K | TX | 로 | ·얼마나 | ·걸 | 려 | ?",
  "How long does the KTX take from Seoul to Busan?": "47 / 13 / How | ·long | ·does | ·the | ·K | TX | ·take | ·from | ·Seoul | ·to | ·Bus | an | ?",
  "고텍이": "3 / 3 / 고 | 텍 | 이",
  "ㅋㅋㅋㅋㅋ": "5 / 3 / ㅋㅋ | ㅋㅋ | ㅋ",
  "뷁": "1 / 2 / (뷁의 앞쪽) | (뷁의 뒤쪽)",
  "2026년 12월 28일": "13 / 9 / 202 | 6 | 년 | · | 12 | 월 | · | 28 | 일",
  // 본문의 표와 본문에 적은 숫자
  "내일 오후 세 시에 회의가 있으니 자료를 미리 읽어 와 주세요.": "35 / 20",
  "We have a meeting at 3 p.m. tomorrow, so please read the materials in advance.": "78 / 20",
  "어머니 생신 선물로 뭐가 좋을지 세 가지만 추천해 줘.": "30 / 20",
  "Recommend just three gift ideas for my mother's birthday.": "57 / 10",
  "밥 먹었어?": "6 / 6 / (밥의 앞쪽) | (밥의 뒤쪽) | ·먹 | 었 | 어 | ?",
  "Did you eat?": "12 / 4",
  "세종대왕은 1443년에 훈민정음을 만들었습니다.": "26 / 17",
  "King Sejong created Hunminjeongeum in 1443.": "43 / 14 / King | ·Se | jong | ·created | ·Hun | min | je | onge | um | ·in | · | 144 | 3 | .",
};

const all: Measured[] = SAMPLES.flatMap(({ ko, en }) => (en ? [ko, en] : [ko]));
const hexBytes = (hex: string) => hex.match(/../g)!.map((pair) => Number.parseInt(pair, 16));
const line = (one: Measured) => `${one.chars} / ${one.tokens} / ${chipsOf(one).map(({ lead, spoken, text }) => `${lead ? "·" : ""}${text === undefined ? `(${spoken})` : text}`).join(" | ")}`;

test.describe("토큰 표", () => {
  test("토막을 이어 붙이면 바이트 하나 틀리지 않고 원래 문장이 된다", () => {
    expect(all.length).toBeGreaterThanOrEqual(20);
    for (const { text, chars, tokens, pieces } of all) {
      const bytes = pieces.flatMap((piece) => (typeof piece === "string" ? [...new TextEncoder().encode(piece)] : hexBytes(piece.hex)));
      expect(new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes))).toBe(text);
      expect(tokens).toBe(pieces.length);
      expect(chars).toBe([...text].length);
    }
  });

  test("개요에 적은 실측 표와 글자 수, 토큰 수, 토막이 같다", () => {
    for (const [text, wanted] of Object.entries(DESIGN_TABLE)) {
      const one = all.find((measured) => measured.text === text);
      expect(one, text).toBeDefined();
      expect(line(one!).startsWith(wanted), `${text}: ${line(one!)}`).toBe(true);
    }
  });

  test("예문마다 이름이 다르고, 처음 보여 주는 예문이 있다", () => {
    expect(new Set(SAMPLES.map(({ id }) => id)).size).toBe(SAMPLES.length);
    expect(new Set(SAMPLES.map(({ label }) => label)).size).toBe(SAMPLES.length);
    expect(sampleById(DEFAULT_ID).ko.text).toBe("대한민국의 수도는 서울입니다.");
    expect(() => sampleById("없는-예문")).toThrow(/없는 예문/);
    expect(BAR_MAX).toBe(Math.max(...all.map(({ chars }) => chars)));
  });
});

test.describe("토막 그리기", () => {
  test("띄어쓰기는 토막 앞에 붙은 것으로, 띄어쓰기뿐인 토막은 따로 읽는다", () => {
    const dinner = chipsOf(sampleById("dinner").ko);
    expect(dinner.map(({ lead }) => lead)).toEqual([false, true, false, false, true, true, false, false, false]);
    expect(dinner[1]).toMatchObject({ text: "저", spoken: "저" });
    const date = chipsOf(sampleById("date").ko);
    expect(date[3]).toMatchObject({ lead: true, text: "", spoken: "띄어쓰기" });
    expect(pieceWords(sampleById("date").ko)).toBe("202, 6, 년, 띄어쓰기, 12, 월, 띄어쓰기, 28, 일");
  });

  test("글자 중간에서 갈린 토막은 그 글자의 어느 쪽인지 바이트의 몫으로 안다", () => {
    const [front, back] = chipsOf(sampleById("bwelk").ko);
    expect(front).toEqual({ lead: false, slices: [{ char: "뷁", from: 0, to: 2 / 3 }], spoken: "뷁의 앞쪽" });
    expect(back).toEqual({ lead: false, slices: [{ char: "뷁", from: 2 / 3, to: 1 }], spoken: "뷁의 뒤쪽" });
    // "써" 앞의 띄어쓰기는 앞쪽 토막에 함께 들어 있다
    const elevator = chipsOf(sampleById("elevator").ko);
    expect(elevator[9]).toEqual({ lead: true, slices: [{ char: "써", from: 0, to: 2 / 3 }], spoken: "써의 앞쪽" });
    expect(elevator[10]).toEqual({ lead: false, slices: [{ char: "써", from: 2 / 3, to: 1 }], spoken: "써의 뒤쪽" });
    // 훈은 첫 바이트만 앞 토막에 들어 있다
    const sejong = chipsOf(sampleById("sejong").ko);
    expect(sejong[9]).toEqual({ lead: true, slices: [{ char: "훈", from: 0, to: 1 / 3 }], spoken: "훈의 앞쪽" });
    expect(sejong[10].slices).toEqual([{ char: "훈", from: 1 / 3, to: 1 }]);
    expect(splitChars(sampleById("elevator").ko)).toEqual(["써"]);
    expect(splitChars(sampleById("capital").ko)).toEqual([]);
    expect(SAMPLES.filter(({ ko }) => splitChars(ko).length > 0).map(({ id }) => id)).toEqual(["elevator", "gift", "rice", "sejong", "bwelk"]);
    // 영어 예문에는 갈린 글자가 없다
    for (const { en } of SAMPLES) if (en) expect(splitChars(en)).toEqual([]);
  });

  test("설명 문장이 세어 둔 숫자만 말한다", () => {
    expect(countLine(sampleById("elevator").ko)).toBe("글자 20 · 토큰 13");
    expect(explain(sampleById("elevator"), false)).toBe("이 예문은 글자로 세면 20개, 토큰으로 세면 13개예요.");
    expect(explain(sampleById("elevator"), true)).toBe("이 예문은 글자로 세면 20개, 토큰으로 세면 13개예요. 같은 뜻으로 옮긴 영어 문장은 글자 43개, 토큰 7개예요. 토큰은 한국어 쪽이 6개 더 많아요.");
    expect(explain(sampleById("capital"), true)).toMatch(/영어 문장은 글자 36개, 토큰 8개예요\. 토큰 수는 같아요\.$/);
    expect(explain(sampleById("ktx"), true)).toMatch(/토큰은 한국어 쪽이 2개 더 적어요\.$/);
    expect(explain(sampleById("bwelk"), true)).toBe("이 예문은 글자로 세면 1개, 토큰으로 세면 2개예요. 이 예문에는 견줄 영어 문장을 두지 않았어요.");
    expect(splitNote(["써"])).toContain("\"써\" 한 글자가 토큰 두 개에 걸쳐 있어요.");
    expect(splitNote(["써"])).toContain("실제로 글자 모양이 그렇게 잘리는 것은 아니에요");
    expect(splitNote([])).toBe("");
  });

  test("리더에 싣는 표가 예문마다 한 줄이다", () => {
    const rows = tableRows();
    expect(rows).toHaveLength(all.length);
    expect(rows.find(([text]) => text === "뷁")).toEqual(["뷁", "1", "2", "뷁의 앞쪽 / 뷁의 뒤쪽"]);
    expect(rows.find(([text]) => text === "Hello")).toEqual(["Hello", "5", "1", "Hello"]);
  });
});

test.describe("연재 지도", () => {
  test("두 편이 공개되면 서로를 잇는다", () => {
    const published = blogs.map(({ slug }) => slug);
    expect(published).toEqual(expect.arrayContaining([FIRST_SLUG, SLUG]));
    expect(mapRows(SLUG, published).slice(0, 2).map(({ state }) => state)).toEqual(["open", "here"]);
    expect(mapRows(SLUG, [FIRST_SLUG, SLUG])[2].state).toBe("soon");
    expect(mapRows(FIRST_SLUG, published)[1]).toMatchObject({ state: "open", href: POST });
  });

  test("첫 글의 지도와 끝 문장에서 이 글로 넘어온다", async ({ page }) => {
    await page.goto(`/blog/${FIRST_SLUG}`);
    const prose = page.locator(".lab-prose");
    await expect(prose.getByRole("navigation", { name: MAP }).locator(`a[href="${POST}"]`)).toContainText(AI_BASICS[1].question);
    await expect(prose.locator(`p a[href="${POST}"]`)).toHaveCount(1);
  });

  test("두 글 모두 연재 띠에 공개된 편이 차례로 나온다", async ({ page }) => {
    // 편이 더 나와도 깨지지 않게, 공개된 편 수는 글 목록에서 센다
    const out = AI_BASICS.filter(({ slug }) => blogs.some((post) => post.slug === slug));
    const total = String(out.length).padStart(2, "0");
    for (const [path, position] of [[`/blog/${FIRST_SLUG}`, `01/${total}`], [POST, `02/${total}`]] as const) {
      await page.goto(path);
      await expect(page.getByText(position, { exact: true })).toBeVisible();
      const band = page.locator('nav[aria-labelledby="series-title"]');
      await expect(band.locator('[aria-current="page"]')).toHaveCount(1);
      await expect(band.locator("li")).toHaveCount(out.length);
      await expect(band.locator("li").first()).toContainText(blogs.find(({ slug }) => slug === FIRST_SLUG)!.title);
      await expect(band.locator("li").nth(1)).toContainText(blogs.find(({ slug }) => slug === SLUG)!.title);
    }
  });
});

test.describe("토큰으로 쪼개 보기 도판", () => {
  test("키보드만으로 예문을 고르고 영어와 나란히 놓는다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const status = lab.getByRole("status");
    const picks = lab.getByRole("group", { name: "예문 고르기" }).getByRole("button");
    const compare = lab.getByRole("button", { name: "영어와 나란히" });
    const first = sampleById(DEFAULT_ID);
    await expect(picks).toHaveText(SAMPLES.map(({ label }) => label));
    await expect(picks.filter({ hasText: first.label })).toHaveAttribute("aria-pressed", "true");
    await expect(status).toHaveText(explain(first, false));
    await expect(lab.getByRole("list", { name: `토큰 ${first.ko.tokens}개` }).getByRole("listitem")).toHaveCount(first.ko.tokens);
    await expect(lab.locator(".ts-row")).toHaveCount(1);

    const elevator = sampleById("elevator");
    await picks.filter({ hasText: elevator.label }).focus();
    await page.keyboard.press("Enter");
    await expect(status).toHaveText(explain(elevator, false));
    await expect(lab.locator(".ts-row").first()).toContainText(`글자${elevator.ko.chars}토큰${elevator.ko.tokens}`);
    // 고른 단추에 초점이 남아 이어서 다른 예문으로 넘어갈 수 있다
    await expect(picks.filter({ hasText: elevator.label })).toBeFocused();
    await expect(picks.filter({ hasText: elevator.label })).toHaveAttribute("aria-pressed", "true");
    const chips = lab.getByRole("list", { name: `토큰 ${elevator.ko.tokens}개` }).getByRole("listitem");
    await expect(chips).toHaveCount(13);
    await expect(chips.nth(3)).toHaveText("이터");
    // 갈린 글자는 어느 쪽인지 읽어 주고, 그림이라는 설명이 따라온다
    await expect(chips.nth(9)).toContainText("써의 앞쪽");
    await expect(chips.nth(10)).toContainText("써의 뒤쪽");
    await expect(lab.locator(".ts-split-note")).toHaveText(splitNote(["써"]));

    await compare.focus();
    await page.keyboard.press("Space");
    await expect(compare).toHaveAttribute("aria-pressed", "true");
    await expect(status).toHaveText(explain(elevator, true));
    await expect(lab.locator(".ts-row")).toHaveCount(2);
    await expect(lab.getByRole("list", { name: `토큰 ${elevator.en!.tokens}개` }).getByRole("listitem")).toHaveText(chipsOf(elevator.en!).map(({ text }) => text!));

    // 영어를 두지 않은 예문에서는 나란히 놓을 것이 없다고 말한다
    const lone = sampleById("bwelk");
    await picks.filter({ hasText: lone.label }).click();
    await expect(lab.locator(".ts-row")).toHaveCount(1);
    await expect(compare).toHaveAttribute("aria-disabled", "true");
    await expect(status).toHaveText(explain(lone, true));
    // 나란히 놓기는 켜 둔 채로 남아, 영어가 있는 예문으로 돌아가면 다시 보인다
    await picks.filter({ hasText: sampleById("ktx").label }).click();
    await expect(lab.locator(".ts-row")).toHaveCount(2);
    await expect(status).toHaveText(explain(sampleById("ktx"), true));
    diag.assertClean("토큰으로 쪼개 보기 도판");
  });

  test("막대의 길이가 글자 수와 토큰 수를 같은 자로 잰 것이다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await lab.getByRole("button", { name: sampleById("meeting").label, exact: true }).click();
    await lab.getByRole("button", { name: "영어와 나란히" }).click();
    const shares = await lab.locator(".ts-bar").evaluateAll((bars) => bars.map((bar) => bar.firstElementChild!.getBoundingClientRect().width / bar.getBoundingClientRect().width));
    const { ko, en } = sampleById("meeting");
    const wanted = [ko.chars, ko.tokens, en!.chars, en!.tokens].map((count) => count / BAR_MAX);
    expect(shares).toHaveLength(4);
    for (const [i, share] of wanted.entries()) expect(Math.abs(shares[i] - share)).toBeLessThan(0.02);
    await expect(lab.getByText(LAB_NOTE)).toBeVisible();
    expect(LAB_NOTE).toContain("tiktoken 0.14.0");
    expect(LAB_NOTE).toContain("o200k_base");
    expect(LAB_NOTE).toContain("2026년 12월 28일");
  });

  test("움직임을 줄이면 토막이 바로 놓인다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: LAB });
      await lab.scrollIntoViewIfNeeded();
      return lab.evaluate(async (el, label) => {
        [...el.querySelectorAll("button")].find((b) => b.textContent === label)?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a instanceof CSSAnimation).length;
      }, sampleById("gift").label);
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
        await lab.getByRole("button", { name: "영어와 나란히" }).click();
        // 가장 긴 문장과 글자가 갈린 문장에서도 넘치지 않는다
        for (const id of ["meeting", "sejong", "elevator"]) {
          await lab.getByRole("button", { name: sampleById(id).label, exact: true }).click();
          await check();
          expect(await lab.evaluate((el) => {
            const edge = el.getBoundingClientRect();
            return [...el.querySelectorAll(".ts-chip, .ts-pick, .ts-bar, .stage-control")].filter((one) => {
              const box = one.getBoundingClientRect();
              return box.left < edge.left - 1 || box.right > edge.right + 1;
            }).length;
          })).toBe(0);
        }
      });
    }
  }
});

test.describe("글", () => {
  test("제목에 편 번호가 없고, 앞 글을 안 읽은 사람을 위한 두 줄과 출처와 실습 상자가 있다", async ({ page }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.title).not.toMatch(/\d\s*편|^\d/);
    expect(post.tldr).toHaveLength(3);
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const href of [
      "https://help.openai.com/en/articles/4936856-what-are-tokens-and-how-to-count-them",
      "https://platform.claude.com/docs/en/about-claude/glossary",
      "https://aistudio.google.com/docs/tokens",
      "https://github.com/openai/tiktoken",
    ]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    // 근거를 찾지 못한 말과 해 보지 않은 일을 쓰지 않는다
    for (const banned of ["흔한 오해", "해 보니", "어느 AI든", "모든 AI"]) await expect(prose).not.toContainText(banned);
    await expect(prose).toContainText("앞 글을 안 읽었다면 이것만");
    await expect(prose.locator(`li a[href="/blog/${FIRST_SLUG}"]:not(.basics-stop)`)).toHaveText("앞 글");
    await expect(prose.getByRole("complementary", { name: "3분 실습: 내 문장은 몇 토막일까" })).toContainText("영어와 나란히");

    const map = prose.getByRole("navigation", { name: MAP });
    await expect(map.locator("li[data-state]")).toHaveCount(13);
    await expect(map.locator('[aria-current="page"]')).toContainText(AI_BASICS[1].question);
    await expect(map.locator(`a[href="/blog/${FIRST_SLUG}"]`)).toContainText(AI_BASICS[0].question);
  });

  test("본문에 적은 숫자가 세어 둔 표와 같다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    // 본문의 표: 한국어 문장 여섯과 그 아래 줄의 같은 뜻의 영어 문장
    const rows = prose.locator("table").first().locator("tbody tr");
    const inTable = ["dinner", "capital", "elevator", "meeting", "gift", "ktx"].map(sampleById);
    const lines = inTable.flatMap(({ ko, en }) => [ko, en!]);
    await expect(rows).toHaveCount(lines.length);
    for (const [i, { text, chars, tokens }] of lines.entries()) await expect(rows.nth(i).locator("td")).toHaveText([text, String(chars), String(tokens)]);
    const sum = (pick: (one: Measured) => number, side: "ko" | "en") => inTable.reduce((total, sample) => total + pick(sample[side]!), 0);
    // 표 아래의 어림: 여섯 문장을 더한 값
    expect([sum((m) => m.chars, "ko"), sum((m) => m.tokens, "ko"), sum((m) => m.chars, "en"), sum((m) => m.tokens, "en")]).toEqual([136, 81, 299, 66]);
    await expect(prose).toContainText("136자에 81토큰");
    await expect(prose).toContainText("299자에 66토큰");
    // 같은 뜻끼리 견준 것: 도판에 영어 문장을 붙여 둔 쌍 모두
    const pairs = SAMPLES.filter(({ en }) => en);
    expect(pairs).toHaveLength(11);
    await expect(prose).toContainText("열한 쌍을 모두 보면, 한국어가 토큰이 더 많이 든 것이 여덟, 같은 것이 둘");
    const sign = pairs.map(({ ko, en }) => Math.sign(ko.tokens - en!.tokens));
    expect([sign.filter((s) => s > 0).length, sign.filter((s) => s === 0).length, sign.filter((s) => s < 0).length]).toEqual([8, 2, 1]);
    const ratios = pairs.map(({ ko, en }) => ko.tokens / en!.tokens);
    expect([Math.min(...ratios).toFixed(2), Math.max(...ratios).toFixed(2)]).toEqual(["0.85", "2.00"]);
  });

  test("사이트맵과 RSS에 나오고, 리더에서는 도판 대신 표로 읽힌다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain(LAB_NOTE);
    expect(item).toContain("뷁의 앞쪽 / 뷁의 뒤쪽");
    expect(item).toContain("내 문장은 몇 토막일까");
    for (const { question } of AI_BASICS) expect(item).toContain(question);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("고르지 못해도 처음 예문의 토막과 다른 예문의 숫자가 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    const first = sampleById(DEFAULT_ID);
    await expect(lab.locator(".ts-chip")).toHaveCount(first.ko.tokens);
    await expect(lab.getByRole("button", { name: "영어와 나란히" })).toBeHidden();
    await expect(lab.locator("noscript p")).toContainText(`엘리베이터 점검 안내문을 써 주세요. (${countLine(sampleById("elevator").ko)})`);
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
  const marker = "영어와 나란히";
  for (const other of ["/blog/hello-world", `/blog/${FIRST_SLUG}`]) expect((await scriptsOf(other)).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
