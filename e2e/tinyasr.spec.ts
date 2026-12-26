/** TinyASR 해설 글: 소리를 들으며 글자를 고치는 순간, 채점 규칙에 따라 달라지는 점수 */
import { existsSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { explainFix, explainHeard, fixAt, fixesOf, fixRows, inSeconds, nextFix, TAKES, textAt, TRACE_SECONDS, viewAt } from "../src/lib/asr-live";
import { LIVE_NOTE } from "../src/lib/asr-takes";
import { errorsIn, grade, lengthOf, readingsOf } from "../src/lib/asr-score";
import { COMBOS, explainScore, MODELS, percent, RULE_NAMES, SAMPLES, SCORE_NOTE, scoreRows, totalOf } from "../src/lib/asr-totals";
import { buildGraph, topicsFor } from "../src/lib/graph/build-graph";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "tinyasr-korean-in-browser-explained";
const POST = `/blog/${SLUG}`;
const HEAR = "소리를 들으며 글자를 고치는 순간 보기";
const SCORE = "채점 규칙에 따라 달라지는 점수 보기";
const PLAY = "소리와 함께 보기";
const NEXT = "다음에 고친 순간";
const LENIENT = { spaces: false, romans: false, digits: false };

/** 실험 출력(lab/out/summary.txt)의 틀린 글자 수/정답 글자 수. 줄마다 빈칸·로마자·숫자 스위치의 2진 차례 */
const SCORE_OUTPUT = `
tinyasr 181/7090 279/9232 337/7256 441/9404 196/7087 295/9230 352/7253 457/9402
whisper-base 649/7090 815/9232 791/7256 964/9404 660/7087 828/9230 802/7253 977/9402
whisper-tiny 956/7093 1172/9235 1103/7259 1328/9407 974/7087 1189/9230 1121/7253 1345/9402
`;

const readable = (text: string) => text.replace(/\s+/g, " ").trim();

test.describe("고친 순간의 계산", () => {
  test("기록의 시간은 늘어나기만 하고 마지막 화면은 소리 끝에 있다", () => {
    expect(TAKES).toHaveLength(3);
    for (const { id, shots, seconds, wave } of TAKES) {
      expect(shots.every(({ at }, i) => i === 0 || at > shots[i - 1].at), id).toBe(true);
      expect(shots.at(-1)!.at, id).toBeLessThanOrEqual(seconds);
      expect(wave, id).toMatch(/^\d{72}$/);
    }
  });

  test("이어 쓴 것은 고침이 아니고, 앞 글자가 달라지면 고침이다", () => {
    const take = { ...TAKES[0], shots: [{ at: 1, text: "큰 습" }, { at: 2, text: "큰 습관" }, { at: 3, text: "큰 숲이 없" }, { at: 4, text: "큰 숲이 없었다." }, { at: 5, text: "큰 숲이 없었다" }] };
    expect(fixesOf(take)).toEqual([{ at: 3, kept: 1, before: "습관", after: "숲이 없" }]);
    expect(viewAt(take, 2.9)).toEqual({ kept: "큰 습관", erased: "", written: "", rest: "" });
    expect(viewAt(take, 3)).toEqual({ kept: "큰", erased: "습관", written: "숲이 없", rest: "" });
    expect(viewAt(take, 3 + TRACE_SECONDS).erased).toBe("");
    expect(textAt(take, 0.5)).toBe("");
    expect(explainHeard(take, 2.5)).toBe("2.5초까지 들은 글자: “큰 습관” 아직 고친 글자가 없어요.");
    expect(explainHeard(take, 0.5)).toBe("0.5초까지 들은 글자: 아직 없음");
    expect(explainFix(take, 0.5)).toBe("아직 고친 글자가 없어요.");
    expect(explainFix(take, 4)).toBe("3.0초에 고친 글자: “습관” → “숲이 없”");
    const cut = { ...take, shots: [{ at: 1, text: "큰 숲. 큰" }, { at: 2, text: "큰 숲." }] };
    expect(explainFix(cut, 2)).toBe("2.0초에 지운 글자: “큰”");
  });

  test("어느 때든 화면 글자는 기록에 있는 글자뿐이다", () => {
    for (const take of TAKES) for (let time = 0; time <= take.seconds; time += 0.1) {
      const { kept, written, rest } = viewAt(take, time);
      expect(readable([kept, written, rest].join(" ")), `${take.id} ${time.toFixed(1)}`).toBe(readable(textAt(take, time)));
    }
  });

  test("문장마다 고친 순간이 있고, 다음 단추가 돌아 처음으로 온다", () => {
    for (const take of TAKES) {
      const fixes = fixesOf(take);
      expect(fixes.length, take.id).toBeGreaterThan(1);
      expect(fixes.every(({ before }) => before.length > 0), take.id).toBe(true);
      expect(nextFix(take, 0)).toEqual(fixes[0]);
      expect(nextFix(take, fixes[0].at)).toEqual(fixes[1]);
      expect(nextFix(take, take.seconds)).toEqual(fixes[0]);
      expect(fixAt(take, take.seconds)).toEqual(fixes.at(-1));
    }
  });
});

test.describe("채점의 계산", () => {
  test("숫자를 읽는 법: 한자어, 한 자리씩, 고유어", () => {
    expect(readingsOf("2017")).toContain("이천십칠");
    expect(readingsOf("330,000")).toContain("삼십삼만");
    expect(readingsOf("802.11")).toContain("팔공이점일일");
    expect(readingsOf("20")).toEqual(expect.arrayContaining(["이십", "스무", "스물"]));
    expect(readingsOf("13")).toContain("열세");
  });

  test("스위치마다 봐주는 것이 다르다", () => {
    const wrong = (truth: string, heard: string, rules = {}) => errorsIn(grade(truth, heard, { ...LENIENT, ...rules }));
    expect(wrong("지난 이백만 년", "지난 200만 년")).toBe(0);
    expect(wrong("지난 이백만 년", "지난 200만 년", { digits: true })).toBe(3);
    expect(wrong("비슈케크(Bishkek)가", "비슈케크가")).toBe(0);
    expect(wrong("비슈케크(Bishkek)가", "비슈케크가", { romans: true })).toBe(7);
    expect(wrong("중앙 정부", "중앙정부")).toBe(0);
    expect(wrong("중앙 정부", "중앙정부", { spaces: true })).toBe(1);
    expect(wrong("나무가 무척 비쌌다.", "나뭇가 비쌌다")).toBe(3);
    // 숫자나 한글이 든 괄호는 읽었을 수 있으니 빼지 않는다
    expect(wrong("거리(50 mi)", "거리 오십 마일")).toBe(0);
    expect(wrong("빛(Noor, 빛)", "빛")).toBeGreaterThan(0);
    expect(wrong("가나다", "")).toBe(3);
    expect(lengthOf(grade("가나다", "가나다라", LENIENT))).toBe(3);
  });

  test("세 모델의 여덟 점수가 실험 출력과 같다", () => {
    expect(MODELS.map(({ id, errors, lengths }) => `${id} ${errors.map((e, i) => `${e}/${lengths[i]}`).join(" ")}`).join("\n")).toBe(SCORE_OUTPUT.trim());
    expect(COMBOS[0]).toEqual(LENIENT);
    expect(new Set(COMBOS.map((rules) => JSON.stringify(rules))).size).toBe(8);
  });
});

test.describe("고치는 순간 도판", () => {
  test("키보드만으로 문장을 고르고 고친 순간을 차례로 옮겨 다닌다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    await lab.getByRole("radio", { name: TAKES[0].name }).focus();
    for (const [i, take] of TAKES.entries()) {
      if (i > 0) await page.keyboard.press("ArrowRight");
      await expect(lab.getByRole("radio", { name: take.name })).toBeChecked();
      const fixes = fixesOf(take);
      for (const [n, fix] of [...fixes, fixes[0]].entries()) {
        if (n > 0) await lab.getByRole("button", { name: NEXT }).press("Enter");
        await expect(lab.locator("del")).toHaveText(fix.before);
        if (fix.after) await expect(lab.locator("ins")).toHaveText(fix.after);
        else await expect(lab.locator("ins")).toHaveCount(0);
        await expect(lab.getByRole("status")).toHaveText(explainFix(take, fix.at));
        await expect(lab.locator(".ear-clock")).toHaveText(inSeconds(fix.at));
      }
      await lab.getByRole("radio", { name: take.name }).focus();
    }
    diag.assertClean("고치는 순간 도판");
  });

  test("물결을 화살표로 밀면 들은 만큼만 글자와 잉크가 는다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    const slider = lab.getByRole("slider", { name: "들은 시간" });
    await slider.focus();
    await page.keyboard.press("Home");
    await expect(lab.locator("[data-paper]")).toHaveText("");
    expect(await slider.getAttribute("aria-valuetext")).toBe("0.0초, 화면 글자: 아직 없음");
    let heard = 0;
    for (let step = 1; step <= 32; step++) {
      await page.keyboard.press("ArrowRight");
      const time = Number((step * 0.1).toFixed(1));
      await expect(lab.locator(".ear-clock")).toHaveText(inSeconds(time));
      const { kept, erased, written, rest } = viewAt(TAKES[0], time);
      expect(readable(await lab.locator("[data-paper]").innerText())).toBe(readable([kept, erased, written, rest].join(" ")));
      const now = await lab.locator("rect[data-heard]").count();
      expect(now).toBeGreaterThanOrEqual(heard);
      heard = now;
    }
    await page.keyboard.press("End");
    await expect(lab.locator("[data-paper]")).toContainText(TAKES[0].shots.at(-1)!.text.slice(-6));
    await expect(lab.locator("rect[data-heard]")).toHaveCount(72);
  });

  test("소리를 틀면 글자가 따라가고, 다시 누르면 멈춘다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    const clock = lab.locator(".ear-clock");
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    await expect(lab.getByRole("button", { name: "멈추기" })).toBeVisible();
    await expect.poll(async () => parseFloat(await clock.innerText())).toBeGreaterThan(3);
    await lab.getByRole("button", { name: "멈추기" }).press("Enter");
    const stopped = await clock.innerText();
    expect(await lab.locator("audio").evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
    await page.waitForTimeout(600);
    await expect(clock).toHaveText(stopped);
    // 문장을 바꾸면 그 문장의 소리로 바뀐다
    await lab.getByRole("radio", { name: TAKES[1].name }).check({ force: true });
    await expect(lab.locator("audio")).toHaveAttribute("src", TAKES[1].audio);
  });

  test("소리를 트는 동안에는 화면 읽기에 끼어들지 않고, 멈추면 들은 데까지의 결과를 알린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    const status = lab.getByRole("status");
    const play = lab.getByRole("button", { name: PLAY });
    // 알림 자리에 글자가 들어갈 때마다 적는다
    const said = await status.evaluateHandle((el) => {
      const texts: string[] = [];
      new MutationObserver(() => { if (el.textContent) texts.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
      return texts;
    });
    await play.press("Enter");
    await expect.poll(async () => parseFloat(await lab.locator(".ear-clock").innerText())).toBeGreaterThan(3);
    // 눈으로 보는 줄은 그동안에도 바뀐다
    await expect(lab.locator(".ear-status")).toContainText("초에 고친 글자");
    expect(await said.jsonValue()).toEqual([]);
    await lab.getByRole("button", { name: "멈추기" }).press("Enter");
    const stopped = parseFloat(await lab.locator(".ear-clock").innerText());
    await expect(status).toContainText(`${inSeconds(stopped)}까지 들은 글자`);
    const spoken = (await status.innerText()).split("까지 들은 글자")[1];
    // 시계는 0.1초까지만 보이므로(3.64초 → 3.6초), 그 숫자로 보일 수 있는 동안의 말 가운데 하나면 맞다
    const heard = [-0.05, 0, 0.05].map((gap) => explainHeard(TAKES[0], stopped + gap).split("까지 들은 글자")[1]);
    expect(heard.some((words) => words === spoken)).toBe(true);
    expect(await said.jsonValue()).toHaveLength(1);
    // 끝까지 틀면 마지막 글자를 알린다
    await play.press("Enter");
    await expect(status).toHaveText("");
    await expect(play).toBeVisible({ timeout: 10_000 });
    await expect(status).toHaveText(explainHeard(TAKES[0], TAKES[0].seconds));
    await expect(status).toContainText(TAKES[0].shots.at(-1)!.text);
    expect(await said.jsonValue()).toHaveLength(2);
  });

  test("재빨리 두 번 눌러도 소리를 틀지 못했다고 하지 않는다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    await lab.locator(".ear-go").evaluate((el: HTMLElement) => { el.click(); el.click(); });
    await expect(lab.getByRole("button", { name: PLAY })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(lab.locator(".ear-status")).not.toContainText("틀지 못했어요");
  });

  test("끝까지 들으면 마지막 글자에서 멈춘다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    await expect(lab.getByRole("button", { name: "멈추기" })).toBeVisible();
    await lab.locator("audio").evaluate((el: HTMLAudioElement) => { el.currentTime = el.duration - 0.5; });
    await expect(lab.getByRole("button", { name: PLAY })).toBeVisible();
    await expect(lab.locator(".ear-clock")).toHaveText(inSeconds(TAKES[0].seconds));
  });

  test("소리를 받지 못하면 까닭을 알리고 글자는 남는다", async ({ page }) => {
    await page.route("**/*.mp3", (route) => route.abort());
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    await expect(lab.getByRole("status")).toContainText("소리를 틀지 못했어요");
    await lab.getByRole("button", { name: NEXT }).press("Enter");
    await expect(lab.getByRole("status")).toHaveText(explainFix(TAKES[0], fixesOf(TAKES[0])[0].at));
  });

  test("움직임을 줄이면 다 쓴 글자를 보여 주고, 움직이는 것이 없다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: HEAR });
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    await expect(lab.locator(".ear-clock")).toHaveText(inSeconds(TAKES[0].seconds));
    const score = page.getByRole("figure", { name: SCORE });
    await score.getByRole("checkbox").first().check({ force: true });
    for (const figure of [lab, score]) expect(await figure.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
  });

  test("소리 파일은 작고, 누르기 전에는 내려받지 않는다", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => { if (request.url().endsWith(".mp3")) asked.push(request.url()); });
    await page.goto(POST);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    expect(asked).toEqual([]);
    for (const { audio } of TAKES) {
      expect(existsSync(`public${audio}`), audio).toBe(true);
      expect(statSync(`public${audio}`).size, audio).toBeLessThan(120 * 1024);
    }
  });
});

test.describe("채점 규칙 도판", () => {
  test("세 문장과 여덟 규칙에서 칸, 한 줄, 막대가 계산과 같다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: SCORE });
    for (const rule of Object.values(RULE_NAMES)) await expect(lab.getByRole("checkbox", { name: rule })).not.toBeChecked();
    for (const sample of SAMPLES) {
      await lab.getByRole("radio", { name: sample.name }).check({ force: true });
      for (const rules of COMBOS) {
        for (const rule of ["spaces", "romans", "digits"] as const) {
          const box = lab.getByRole("checkbox", { name: RULE_NAMES[rule] });
          if ((await box.isChecked()) === rules[rule]) continue;
          await box.focus();
          await page.keyboard.press("Space");
        }
        const cells = grade(sample.truth, sample.heard, rules);
        await expect(lab.locator(".grid-paper li")).toHaveCount(cells.length);
        await expect(lab.locator(".grid-paper [data-wrong]")).toHaveCount(errorsIn(cells));
        await expect(lab.getByRole("status")).toHaveText(explainScore(errorsIn(cells), lengthOf(cells)));
        for (const model of MODELS) await expect(lab.locator(`[data-model='${model.id}'] strong`)).toHaveText(percent(totalOf(model, rules)));
      }
    }
    diag.assertClean("채점 규칙 도판");
  });

  test("잰 조건과 여덟 줄 표가 있다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: SCORE });
    await expect(lab.getByText(SCORE_NOTE)).toBeVisible();
    await lab.getByText("여덟 가지 규칙의 점수를 표로 보기").click();
    await expect(lab.locator("details tbody tr")).toHaveCount(8);
  });
});

test.describe("화면", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 넘치거나 끊기는 글자가 없고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        const fits = async (label: string) => expect(await horizontalOverflow(page), label).toEqual({ overflow: 0, culprits: [] });
        await fits("처음");
        expect(await seriousA11yViolations(page)).toEqual([]);
        // 본문 표의 이름과 숫자가 줄 가운데서 끊기지 않는다
        expect(await page.locator(".lab-prose > div > table :is(td, th)").evaluateAll((cells) => cells.flatMap((cell) => {
          const cut: string[] = [];
          const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) {
            const node = walk.currentNode as Text;
            for (const word of node.data.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, word.index);
              range.setEnd(node, word.index + word[0].length);
              if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) cut.push(word[0]);
            }
          }
          return cut;
        }))).toEqual([]);
        const hear = page.getByRole("figure", { name: HEAR });
        for (const take of TAKES) {
          await hear.getByRole("radio", { name: take.name }).check({ force: true });
          const tops: number[] = [];
          for (const fix of fixesOf(take)) {
            tops.push(await hear.locator(".ear-strip").evaluate((el) => (el as HTMLElement).offsetTop));
            await fits(`${take.name} ${fix.at}초`);
            await hear.getByRole("button", { name: NEXT }).click();
          }
          // 글자가 늘어도 물결이 아래로 밀리지 않는다
          if (width >= 390) expect(new Set(tops).size, `${take.name} 물결 자리 ${tops}`).toBe(1);
        }
        const score = page.getByRole("figure", { name: SCORE });
        for (const box of await score.getByRole("checkbox").all()) await box.check({ force: true });
        for (const { name } of SAMPLES) {
          await score.getByRole("radio", { name }).check({ force: true });
          await fits(name);
        }
        for (const figure of [hear, score]) await figure.locator("summary").click();
        await fits("표를 편 뒤");
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("글", () => {
  test("공식 데모와 원문 링크, 라이선스, 하지 않은 것이 있고 초안의 흔적은 없다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const text of ["GPL-3.0", "합성 음성", "150문장", "확인하지 못했", "열어 둔 탭에서는", "새로 고치면 페이지가 열리지 않았어요", "5.51%", "12.89%", "19.09%", "99개 언어"]) await expect(prose).toContainText(text);
    for (const href of ["https://dkaraush.github.io/tinyasr/web/", "https://huggingface.co/TelegramMessenger/TinyASR"]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    await expect(prose).not.toContainText("@@");
  });

  test("모델과 WASM은 사이트에 싣지 않는다", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));
    await page.goto(POST);
    await page.waitForLoadState("networkidle");
    expect(asked.filter((url) => /\.(wasm|tzf|onnx|gz|bin)(\?|$)/.test(url))).toEqual([]);
  });

  test("지식 그래프, 사이트맵, RSS에 나온다", async ({ page, request }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.draft).toBe(false);
    const doc = { kind: "post" as const, slug: SLUG, title: post.title, summary: "", href: POST, terms: post.tags };
    expect(topicsFor(doc).map(({ id }) => id)).toContain("open-models");
    expect(buildGraph([doc]).nodes.map(({ id }) => id)).toContain(`post:${SLUG}`);
    await page.goto("/graph");
    await expect(page.locator(`section[aria-labelledby=graph-index] a[href="${POST}"]`)).toHaveCount(1);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    // 리더에서는 도판 대신 같은 값의 표를 준다
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [LIVE_NOTE, SCORE_NOTE, ...TAKES.flatMap((take) => fixRows(take).flat()), ...scoreRows().flatMap(({ cells }) => cells)]) expect(item).toContain(text);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림, 글, 표만으로 두 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const hear = page.getByRole("figure", { name: HEAR });
    await expect(hear.locator("del")).toHaveText(fixesOf(TAKES[0])[0].before);
    await expect(hear.locator("ins")).toHaveText(fixesOf(TAKES[0])[0].after);
    await hear.locator("summary").click();
    await expect(hear.locator("details tbody tr")).toHaveCount(TAKES.reduce((sum, take) => sum + fixesOf(take).length, 0));
    const score = page.getByRole("figure", { name: SCORE });
    await expect(score.locator(".grid-paper li").first()).toBeVisible();
    await score.locator("summary").click();
    await expect(score.locator("details tbody tr")).toHaveCount(8);
    for (const figure of [hear, score]) for (const role of ["slider", "radio", "checkbox", "button"] as const) await expect(figure.getByRole(role)).toHaveCount(0);
  });
});

test("도판 코드는 이 글에서만 내려받고 하나에 10KB 를 넘지 않는다", async ({ page }) => {
  const scriptsOf = async (path: string) => {
    const urls = new Set<string>();
    page.on("response", (res) => { if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) urls.add(res.url()); });
    await page.goto(path);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    page.removeAllListeners("response");
    return Promise.all([...urls].map((url) => page.request.get(url).then((res) => res.text())));
  };
  const other = (await scriptsOf("/blog/hello-world")).join("\n");
  const own = await scriptsOf(POST);
  for (const marker of [PLAY, "여덟 가지 규칙의 점수를 표로 보기"]) {
    expect(other).not.toContain(marker);
    const holders = own.filter((body) => body.includes(marker));
    expect(holders.length, marker).toBeGreaterThan(0);
    for (const body of holders) {
      test.info().annotations.push({ type: "gzip", description: `${marker}: ${gzipSync(body).length}바이트` });
      expect(gzipSync(body).length, marker).toBeLessThanOrEqual(10 * 1024);
    }
  }
});
