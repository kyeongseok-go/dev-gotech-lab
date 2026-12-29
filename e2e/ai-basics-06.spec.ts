/** "AI 알고 쓰기" 여섯째 글: 확인할 곳에 형광펜을 칠하는 도판과 글 */
import { gzipSync } from "node:zlib";
import { AI_BASICS, mapRows } from "../src/lib/ai-basics";
import {
  CHECKED, DONE_LINE, explain, FIRST_LINE, foundSpots, headline, isDone, isSpot, KIND_COLUMNS, kindOf, kindRows, KINDS, LAB_NOTE, leavesMark, partOf, PARTS, revealAll, SHEET_TEXT, SPOT_COLUMNS, spotRows, SPOTS, statusLine, toggle, toneLines, TONES,
} from "../src/lib/check-spots";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "ai-basics-06-check-answers";
const SERIES = ["ai-basics-01-next-word", "ai-basics-02-tokens", "ai-basics-03-context-window", "ai-basics-04-ask-well", "ai-basics-05-cutoff-and-search", SLUG];
const [FIRST_SLUG, , , FOURTH_SLUG, FIFTH_SLUG] = SERIES;
const POST = `/blog/${SLUG}`;
const LAB = "확인할 곳에 형광펜 칠하기";
const MAP = "AI 알고 쓰기 연재 지도";
const SPOT_IDS = SPOTS.map(({ id }) => id);
/** 도판이 넘지 말아야 할 말: 칠한 곳이 틀렸다고 하거나, 확인하면 맞다고 잘라 말하기 */
const OVERCLAIM = /틀렸어요|틀린 말이에요|거짓말|가짜예요|믿어도 돼요|맞는 답이에요|정확해요/;

test.describe("지어낸 글과 확인할 것", () => {
  test("확인할 것은 다섯 가지이고, 글에는 확인할 곳 일곱과 말투 둘이 있다", () => {
    expect(CHECKED).toBe("2026-12-29");
    expect(KINDS.map(({ label }) => label)).toEqual(["날짜와 숫자", "사람 이름과 직함", "따옴표 인용", "문서와 연구의 이름", "링크"]);
    expect(PARTS).toHaveLength(11);
    expect(new Set(PARTS.map(({ id }) => id)).size).toBe(PARTS.length);
    expect(SPOTS.map(({ kind }) => kind)).toEqual(["figure", "person", "quote", "figure", "document", "figure", "link"]);
    // 다섯 가지가 글에 하나 이상씩 들어 있다
    for (const { id } of KINDS) expect(SPOTS.some(({ kind }) => kind === id)).toBe(true);
    expect(TONES.map(({ text }) => text)).toEqual(["잘 알려진 대로", "의심할 여지 없이"]);
    expect(PARTS.filter(({ kind }) => kind === "plain")).toHaveLength(2);
    // 표시가 남지 않는 토막과 말투에는 알려 줄 말이 있고, 확인할 곳에는 없다
    for (const part of PARTS) expect(Boolean(part.note)).toBe(!isSpot(part));
    expect(() => kindOf("없는-종류")).toThrow();
    expect(() => partOf("없는-토막")).toThrow();
    // 주소는 실제 사이트에 쓰이지 않는 이름으로 끝난다
    expect(partOf("address").text).toContain(".example/");
    expect(SHEET_TEXT).toBe(PARTS.map(({ text }) => text).join(" "));
  });

  test("누르면 표시가 켜지고 꺼지며, 받은 배열은 바뀌지 않는다", () => {
    const start: readonly string[] = Object.freeze(["opened"]);
    expect(toggle(start, "director")).toEqual(["opened", "director"]);
    expect(toggle(start, "opened")).toEqual([]);
    expect(toggle(start, "known")).toEqual(["opened", "known"]);
    // 확인할 사실이 없는 토막은 표시가 남지 않는다
    expect(toggle(start, "hello")).toEqual(["opened"]);
    expect(toggle(start, "hello")).not.toBe(start);
    expect(start).toEqual(["opened"]);
    expect(leavesMark(partOf("known"))).toBe(true);
    expect(leavesMark(partOf("praise"))).toBe(false);
    // 남은 곳을 보여 주면 확인할 곳이 모두 칠해지고, 먼저 찾은 말투 표시는 남는다
    const all = revealAll(["known", "rank"]);
    expect(all).toEqual(["known", "rank", ...SPOT_IDS.filter((id) => id !== "rank")]);
    expect(isDone(all)).toBe(true);
    expect(isDone(SPOT_IDS.slice(1))).toBe(false);
    expect(foundSpots(["known", "rank", "opened"]).map(({ id }) => id)).toEqual(["opened", "rank"]);
  });

  test("도판의 말이 무엇으로 확인하는지까지만 말하고, 틀렸다고 하지 않는다", () => {
    expect(headline([])).toBe("확인할 곳 7곳 가운데 0곳을 칠했어요");
    expect(headline(["opened", "known"])).toBe("확인할 곳 7곳 가운데 1곳을 칠했어요");
    expect(headline(SPOT_IDS)).toBe("확인할 곳 7곳을 모두 칠했어요");
    expect(FIRST_LINE).toBe("확인해야 한다고 생각하는 토막을 눌러 보세요. 확인할 곳은 7곳이고, 자신 있게 들리게 하는 말이 2곳 섞여 있어요.");
    expect(explain("opened", ["opened"])).toBe("날짜와 숫자예요. 그 기관이 직접 낸 자료에서 같은 숫자를 찾아요. 숫자가 있으면 언제의 숫자인지도 봐요.");
    expect(explain("director", ["director"])).toMatch(/^사람 이름과 직함이에요\. /);
    expect(explain("director", [])).toContain("이곳은 사람 이름과 직함이라 확인할 곳이에요.");
    expect(explain("opened", [])).toBe('"이 도서관은 1987년 4월에 문을 열었습니다."의 표시를 지웠어요. 이곳은 날짜와 숫자라 확인할 곳이에요.');
    expect(explain("known", ["known"])).toBe("자신 있게 들리게 하는 말이에요. 확인할 수 있는 사실은 들어 있지 않아요. 이런 말이 붙었다고 앞뒤 문장이 맞는 것은 아니에요.");
    expect(explain("hello", [])).toBe("인사말이에요. 따로 확인할 사실이 없어요.");
    expect(statusLine([], null)).toBe(FIRST_LINE);
    expect(statusLine(SPOT_IDS, null)).toBe(DONE_LINE);
    expect(statusLine(SPOT_IDS, "address")).toBe(`${explain("address", SPOT_IDS)} ${DONE_LINE}`);
    const lines = [FIRST_LINE, DONE_LINE, ...PARTS.flatMap(({ id }) => [explain(id, [id]), explain(id, [])]), ...KINDS.flatMap(({ basis, how }) => [basis, how]), ...toneLines()];
    for (const line of lines) {
      expect(line.length).toBeGreaterThan(0);
      expect(line).not.toMatch(OVERCLAIM);
    }
    // 종류 이름 뒤에 붙는 말이 받침에 맞다
    expect(SPOTS.map(({ id }) => explain(id, [id]).split(". ")[0])).toEqual(["날짜와 숫자예요", "사람 이름과 직함이에요", "따옴표 인용이에요", "날짜와 숫자예요", "문서와 연구의 이름이에요", "날짜와 숫자예요", "링크예요"]);
    for (const word of ["연습용으로 제가 지어 쓴 것", "AI에게 받은 답이 아니에요", "모두 실제로 없어요", "OpenAI, Anthropic, Google의 도움말(2026년 12월 29일 확인)", "어떻게 확인할지는 제가 풀어 쓴 것", "틀린 곳이 아니라 맞는지 봐야 하는 곳"]) expect(LAB_NOTE).toContain(word);
  });

  test("본문과 리더에 싣는 표가 종류마다, 확인할 곳마다 한 줄이다", () => {
    expect(KIND_COLUMNS).toEqual(["확인할 것", "도움말에 적힌 말", "확인하는 법"]);
    expect(kindRows()).toHaveLength(5);
    expect(kindRows()[4]).toEqual(["링크", "OpenAI 도움말은 정확해야 할 때 링크를 직접 열어 출처를 확인하라고 적었어요.", "직접 눌러서 열리는지 봐요. 열리면 답에 적힌 내용이 그 글에 있는지 봐요."]);
    // 가운데 칸은 어느 회사의 도움말인지 밝힌다
    for (const [, basis] of kindRows()) expect(basis).toMatch(/^(OpenAI|Gemini) 도움말은 /);
    expect(SPOT_COLUMNS).toEqual(["글의 토막", "무엇인가", "확인하는 법"]);
    expect(spotRows()).toHaveLength(SPOTS.length);
    expect(spotRows()[1]).toEqual(["초대 관장은 한도윤 박사였고,", "사람 이름과 직함", kindOf("person").how]);
    expect(toneLines()).toHaveLength(2);
  });
});

test.describe("연재 지도", () => {
  test("여섯 편이 공개되면 서로를 잇는다", () => {
    const published = blogs.map(({ slug }) => slug);
    expect(published).toEqual(expect.arrayContaining(SERIES));
    expect(mapRows(SLUG, published).slice(0, 6).map(({ state }) => state)).toEqual(["open", "open", "open", "open", "open", "here"]);
    expect(mapRows(FIFTH_SLUG, published)[5]).toMatchObject({ state: "open", href: POST });
  });

  test("다섯째 글의 지도와 끝 문장에서 이 글로 넘어온다", async ({ page }) => {
    await page.goto(`/blog/${FIFTH_SLUG}`);
    const prose = page.locator(".lab-prose");
    await expect(prose.getByRole("navigation", { name: MAP }).locator(`a[href="${POST}"]`)).toContainText(AI_BASICS[5].question);
    await expect(prose.locator(`p a[href="${POST}"]`)).toHaveText("다음 글");
  });

  test("연재 띠에 이 글이 여섯째로 나온다", async ({ page }) => {
    const out = AI_BASICS.filter(({ slug }) => blogs.some((post) => post.slug === slug));
    await page.goto(POST);
    await expect(page.getByText(`06/${String(out.length).padStart(2, "0")}`, { exact: true })).toBeVisible();
    const band = page.locator('nav[aria-labelledby="series-title"]');
    await expect(band.locator("li")).toHaveCount(out.length);
    await expect(band.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(band.locator("li").nth(5)).toContainText(blogs.find(({ slug }) => slug === SLUG)!.title);
  });
});

test.describe("형광펜 도판", () => {
  test("키보드만으로 칠하고 지우고, 남은 곳을 보고 처음으로 돌아간다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const status = lab.getByRole("status");
    const part = (id: string) => lab.getByRole("button", { name: partOf(id).text, exact: true });
    const reveal = lab.getByRole("button", { name: "남은 곳 보여 주기" });
    const reset = lab.getByRole("button", { name: "처음으로" });
    const shows = async (marked: readonly string[], last: string | null) => {
      await expect(status).toHaveText(statusLine(marked, last));
      await expect(lab.locator(".cs-head")).toHaveText(headline(marked));
      await expect(lab.locator('.cs-part[data-kind="spot"][aria-pressed="true"]')).toHaveCount(foundSpots(marked).length);
      await expect(lab.locator(".cs-found li b")).toHaveText(foundSpots(marked).map(({ kind }) => kindOf(kind).label));
      for (const { id } of PARTS.filter(leavesMark)) await expect(part(id)).toHaveAttribute("aria-pressed", String(marked.includes(id)));
    };

    // 처음: 아무 데도 칠해져 있지 않다
    await expect(lab.locator(".cs-part")).toHaveCount(PARTS.length);
    await expect(lab.locator(".cs-tag")).toHaveText("연습용으로 지어낸 글");
    await expect(reset).toHaveAttribute("aria-disabled", "true");
    await shows([], null);

    // 확인할 곳을 누르면 칠해지고 확인하는 법이 한 줄 생긴다
    await part("opened").focus();
    await page.keyboard.press("Enter");
    await shows(["opened"], "opened");
    await expect(lab.locator(".cs-found li").first()).toContainText(kindOf("figure").how);

    // Tab 으로 다음 토막으로 가서 스페이스로 칠한다
    await page.keyboard.press("Tab");
    await expect(part("director")).toBeFocused();
    await page.keyboard.press("Space");
    await shows(["opened", "director"], "director");

    // 자신 있는 말투는 형광펜 대신 밑줄이 남고, 확인할 곳의 수는 그대로다
    await part("known").focus();
    await page.keyboard.press("Enter");
    await shows(["opened", "director", "known"], "known");
    await expect(part("known")).toHaveAttribute("data-kind", "tone");

    // 확인할 사실이 없는 토막은 표시가 남지 않는다
    await part("hello").focus();
    await page.keyboard.press("Enter");
    await shows(["opened", "director", "known"], "hello");
    await expect(part("hello")).not.toHaveAttribute("aria-pressed");

    // 다시 누르면 지워진다
    await part("opened").focus();
    await page.keyboard.press("Enter");
    await shows(["director", "known"], "opened");

    // 남은 곳을 보여 주면 일곱 곳이 모두 칠해지고, 처음으로 돌아가면 다 지워진다
    await reveal.focus();
    await page.keyboard.press("Enter");
    const all = revealAll(["director", "known"]);
    await shows(all, null);
    await expect(lab.locator(".cs-head")).toHaveAttribute("data-done", "true");
    await expect(reveal).toHaveAttribute("aria-disabled", "true");
    await reset.focus();
    await page.keyboard.press("Enter");
    await shows([], null);
    await expect(lab.getByText(LAB_NOTE)).toBeVisible();
    diag.assertClean("형광펜 도판");
  });

  test("움직임을 줄이면 형광펜이 바로 칠해진다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: LAB });
      await lab.scrollIntoViewIfNeeded();
      return lab.evaluate(async (el) => {
        el.querySelector<HTMLButtonElement>('.cs-part[data-kind="spot"]')?.click();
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
            return [...el.querySelectorAll(".cs-sheet, .cs-part, .cs-tag, .stage-control, .cs-key li, .cs-head, .cs-found li")].filter((one) => {
              const box = one.getBoundingClientRect();
              return box.left < edge.left - 1 || box.right > edge.right + 1;
            }).length;
          })).toBe(0);
        };
        await check();
        await lab.getByRole("button", { name: partOf("known").text, exact: true }).click();
        await lab.getByRole("button", { name: "남은 곳 보여 주기" }).click();
        await expect(lab.locator(".cs-head")).toHaveText(headline(SPOT_IDS));
        await expect(lab.locator(".cs-found li")).toHaveCount(SPOTS.length);
        await check();
      });
    }
  }
});

test.describe("글", () => {
  test("제목과 줄인 문장이 본문만큼만 말하고, 출처와 실습 상자가 있다", async ({ page }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.title).not.toMatch(/\d\s*편|^\d/);
    expect(post.title).toBe("자신 있게 말하는 AI, 믿어도 될까: 환각과 확인할 다섯 가지");
    expect(post.tldr).toHaveLength(3);
    expect(post.date.slice(0, 10)).toBe("2026-12-29");
    // 줄인 문장: 누가 적었는지를 밝히고, 믿지 말라거나 늘 틀린다고 잘라 말하지 않는다
    for (const short of [post.description ?? "", ...(post.tldr ?? [])]) {
      expect(short).toMatch(/도움말|논문|결정문/);
      expect(short).not.toMatch(/거짓말|믿으면 안|믿지 마|늘 틀|항상 틀|없앨 수 없|곧 없어|66%|56%|해결/);
    }
    expect(`${post.description} ${post.tldr?.[0]}`).toContain("2026년 12월 29일");
    expect(post.tldr?.[1]).toContain("179명");
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const href of [
      "https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth",
      "https://support.claude.com/en/articles/8525154-claude-is-providing-incorrect-or-misleading-responses-what-s-going-on",
      "https://support.claude.com/en/articles/8241188-claude-is-producing-links-that-don-t-work-and-falsely-claiming-that-it-has-sent-emails-or-produced-external-documents-what-s-going-on",
      "https://support.google.com/gemini/answer/16279220?hl=en",
      "https://support.google.com/gemini/answer/14262426?hl=en",
      "https://openai.com/index/why-language-models-hallucinate/",
      "https://arxiv.org/abs/2509.04664",
      "https://arxiv.org/abs/2401.13835",
      "https://assets.kpmg.com/content/dam/kpmgsites/xx/pdf/2025/05/trust-attitudes-and-use-of-ai-global-report.pdf",
      "https://storage.courtlistener.com/recap/gov.uscourts.nysd.575368/gov.uscourts.nysd.575368.54.0_4.pdf",
      "https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations",
    ]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    // 근거를 찾지 못한 말, 해 보지 않은 일, 속이려는 뜻을 담은 말, 한쪽으로 잘라 말한 것, 지어낸 답을 쓰지 않는다
    for (const banned of ["흔한 오해", "짐작하기 쉬", "헷갈리기 쉬", "해 보니", "물어보니", "어느 AI든", "모든 AI", "결론부터", "한 줄 요약", "제 판단", "제 생각", "—", "₩", "$", "무조건", "AI의 답:", "거짓말", "없앨 수 없어요", "곧 없어", "믿으면 안 돼요", "찾지 못했"]) await expect(prose).not.toContainText(banned);
    await expect(prose).toContainText("앞 글을 안 읽었다면 이것만");
    await expect(prose.locator(`li a[href="/blog/${FIRST_SLUG}"]:not(.basics-stop)`)).toHaveText("첫 글");
    await expect(prose.locator(`li a[href="/blog/${FIFTH_SLUG}"]:not(.basics-stop)`)).toHaveText("다섯째 글");
    await expect(prose.locator(`p a[href="/blog/${FOURTH_SLUG}"]:not(.basics-stop)`)).toHaveText("넷째 글");
    // 숫자의 조건, 읽은 범위, 문서가 누구에게 쓴 것인지, 지어낸 글이라는 단서
    for (const line of [
      "이 숫자는 2025년의 두 모델(gpt-5-thinking-mini와 o4-mini)을 한 가지 시험으로 견준 것이에요.",
      "지금 앱에서 답하는 모델이 얼마나 틀리는지를 알려 주는 숫자가 아니에요.",
      "저는 논문의 초록과 서론(1절)을 읽었고, 뒤쪽의 증명은 따라가지 않았어요.",
      "참가자는 미국에 사는 영어 원어민이었고 두 실험을 합쳐 301명, 그 가운데 길이를 바꾼 둘째 실험은 179명이었어요.",
      "긴 설명의 길이는 가운데값으로 모델에 따라 115낱말, 64낱말, 95낱말이었어요.",
      "이 실험의 조건에서 길이가 믿음을 올렸고, 가려내는 눈은 그대로였다는 데까지예요.",
      "이 두 숫자는 \"드물게\"까지 더한 것이에요.",
      "스스로 답한 설문이라, 보고서도 실제보다 적게 답했을 수 있다고 적었어요.",
      "2023년의 일이고 한 사건의 기록이라, 지금의 앱이 되물으면 똑같이 답한다는 뜻은 아니에요.",
      "오른쪽 칸의 확인하는 법은 도움말의 말이 아니라 제가 풀어 쓴 것이에요.",
      "다섯 가지로 나눈 것은 도움말에 적힌 구분이 아니라 이 글에서 묶은 것이에요.",
      "이 문서는 Claude를 불러 쓰는 개발자를 위한 것이고, 얼마나 줄어드는지 숫자는 이 문서에 적혀 있지 않아요.",
      "거꾸로 답이 매번 같다고 맞다고 볼 수는 없어요.",
      "없어진다고 적지는 않았어요.",
      "그림 속 글은 AI에게 받은 답이 아니에요.",
      "학술지 쪽 페이지는 제가 열었을 때 열리지 않아서 직접 보지 못했어요",
      "보고서에 찍힌 쪽 번호로 13쪽, 15쪽, 68쪽의 도표 37, 75쪽, 76쪽을 읽었어요",
      "1쪽, 10쪽, 11쪽, 19쪽, 20쪽을 읽었어요",
    ]) await expect(prose).toContainText(line);

    const tryIt = prose.getByRole("complementary", { name: "3분 실습: 내가 잘 아는 것을 물어 틀린 곳 찾기" });
    await expect(tryIt.locator("ol > li")).toHaveCount(5);
    await expect(tryIt).toContainText("다섯 문장으로 설명해 줘. 사람 이름과 숫자, 연도를 넣어서.");
    await expect(tryIt).toContainText("방금 답에서 확실하지 않은 곳에 표시해 줘.");
    await expect(tryIt).toContainText("직접 돌려 본 결과가 아니에요");
    await expect(tryIt).toContainText("어떤 답이 나올지는 적지 않았어요");
    await expect(tryIt).toContainText("답은 보낼 때마다 달라질 수 있어요");
    await expect(tryIt).toContainText("AI가 표시해 준 곳도 확인된 것이 아니에요");

    const map = prose.getByRole("navigation", { name: MAP });
    await expect(map.locator("li[data-state]")).toHaveCount(13);
    await expect(map.locator('[aria-current="page"]')).toContainText(AI_BASICS[5].question);
    await expect(map.locator(`a[href="/blog/${FIFTH_SLUG}"]`)).toContainText(AI_BASICS[4].question);
  });

  test("본문의 표와 도판 설명이 도판의 값과 같다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    const says = (text: string) => expect(prose).toContainText(text);
    // 본문의 표는 도판이 쓰는 다섯 가지와 한 글자도 다르지 않다
    const table = prose.locator("table").first();
    expect(await table.locator("thead th").allTextContents()).toEqual([...KIND_COLUMNS]);
    expect(await table.locator("tbody tr").evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent ?? "")))).toEqual(kindRows());

    // 도판의 처음 모습과 눌렀을 때의 말
    expect(partOf("opened")).toMatchObject({ text: "이 도서관은 1987년 4월에 문을 열었습니다.", kind: "figure" });
    await says('"이 도서관은 1987년 4월에 문을 열었습니다."를 누르면 그 토막에 주홍 형광펜이 그어지고, 아래에 "날짜와 숫자"라는 이름과 확인하는 법이 한 줄 생겨요.');
    expect(partOf("known")).toMatchObject({ text: "잘 알려진 대로", kind: "tone" });
    expect(partOf("known").note).toContain("확인할 수 있는 사실은 들어 있지 않아요");
    await says('"잘 알려진 대로"를 누르면 형광펜 대신 물결 밑줄이 그어지고, 확인할 수 있는 사실이 들어 있지 않은 말이라고 알려 줘요.');
    expect([SPOTS.length, KINDS.length, TONES.length]).toEqual([7, 5, 2]);
    await says("이 글에서 확인할 곳은 7곳이고 다섯 가지로 나뉘어요.");
    const count = (kind: string) => SPOTS.filter((one) => one.kind === kind).length;
    expect(["figure", "person", "quote", "document", "link"].map(count)).toEqual([3, 1, 1, 1, 1]);
    await says("날짜와 숫자가 세 곳이고, 사람 이름과 직함, 따옴표 인용, 문서와 연구의 이름, 링크가 한 곳씩이에요.");
    await says("자신 있게 들리게 하는 말은 2곳 섞여 있어요.");
    await says("새별시립도서관은 없는 곳이고, 글 속의 사람과 숫자, 문서, 주소도 모두 제가 지어냈어요.");
    // 글 끝의 그림 속 글 이야기
    for (const word of ["새별시립도서관", "한도윤 박사", "「새별시 도서관 백서 2024」", ".example"]) expect(SHEET_TEXT).toContain(word);
    await says("새별시립도서관, 한도윤 박사, 「새별시 도서관 백서 2024」는 지어낸 이름이에요.");
    await says("확인할 곳 7곳과 말투 2곳은 이 글에서 정한 기준으로 갈랐어요.");
    expect(partOf("praise")).toMatchObject({ text: "지역을 대표하는 도서관입니다.", kind: "plain" });
    // OpenAI 글의 표에서 옮긴 숫자
    await says("한 모델은 문제의 52%에 답을 내놓지 않았고 다른 모델은 1%에만 그랬어요. 맞힌 비율은 22%와 24%로 비슷했는데, 틀린 답을 낸 비율은 26%와 75%였어요.");
    expect(52 + 22 + 26).toBe(100);
    expect(1 + 24 + 75).toBe(100);
    expect(75 / 26).toBeGreaterThan(2.8);
    // 보고서 도표의 세 칸은 더해서 100이고, 본문의 두 숫자는 "드물게"까지 더한 값이다
    expect([34 + 24 + 42, 44 + 25 + 31, 4 + 40 + 56]).toEqual([100, 100, 100]);
    expect([24 + 42, 25 + 31]).toEqual([66, 56]);
    expect(60 + 60 + 59).toBe(179);
  });

  test("사이트맵과 RSS에 나오고, 리더에서는 도판 대신 표와 글로 읽힌다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain("AI에게 받은 답이 아니에요");
    expect(item).toContain("연습용으로 지어낸 글");
    expect(item).toContain("내가 잘 아는 것을 물어 틀린 곳 찾기");
    for (const { label } of KINDS) expect(item).toContain(label);
    for (const word of ["새별시립도서관", "한도윤 박사", "saebyeol-lib.example/history", "잘 알려진 대로", "의심할 여지 없이"]) expect(item).toContain(word);
    for (const { question } of AI_BASICS) expect(item).toContain(question);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("누르지 못해도 지어낸 글과 확인할 곳의 표가 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.getByRole("button", { name: "남은 곳 보여 주기" })).toBeHidden();
    await expect(lab.getByRole("button", { name: "처음으로" })).toBeHidden();
    await expect(lab.locator(".cs-part")).toHaveCount(PARTS.length);
    await expect(lab.locator(".cs-head")).toHaveText(headline([]));
    await expect(lab.locator("noscript table tbody tr")).toHaveCount(SPOTS.length);
    await expect(lab.locator("noscript li")).toHaveCount(TONES.length);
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
  const marker = "남은 곳 보여 주기";
  for (const other of ["/blog/hello-world", `/blog/${FIFTH_SLUG}`]) expect((await scriptsOf(other)).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
