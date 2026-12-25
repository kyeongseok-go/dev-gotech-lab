/** TypeScript 7.1 콘텐츠 매퍼 해설 글: 오류가 돌아가는 줄, 글자 세는 단위를 착각한 열두 가지 결과 */
import { gzipSync } from "node:zlib";
import { cut, FOUND, inWords, ORIGINAL, PATH_NOTE, PATHS, threadsOf, TRUE_SPOT } from "../src/lib/ts-mapper-path";
import { BOARD_SUMMARY, bytesOf, FILES, OUTCOMES, rulerOf, trialName, TRIALS, UNITS_NOTE } from "../src/lib/ts-mapper-units";
import { buildGraph, topicsFor } from "../src/lib/graph/build-graph";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "typescript-content-mapper-explained";
const POST = `/blog/${SLUG}`;
const PATH = "위치 짝에 따라 오류가 돌아가는 줄 보기";
const UNITS = "글자 세는 단위를 착각했을 때의 열두 가지 결과";

/** 실험 출력(lab/results/17-figure1.txt)에서 명령마다 첫 오류 줄. 경로만 줄였다 */
const PATH_OUTPUT = {
  matched: "messages.toml:10:1 - error TS2300: Duplicate identifier 'submit'.",
  none: "messages.toml:4:14 - error TS2300: Duplicate identifier 'submit'.",
  atom: "messages.toml:7:17 - error TS2300: Duplicate identifier 'submit'.",
  verbatim: "messages.toml:1:1 - error TS18073: The content mapper 'ko-messages-mapper' produced a verbatim mapping that does not match the original content (virtual offset 37, original offset 81).",
};

/** 실험 출력(lab/results/12-unit-matrix.txt)의 자리와 오류 번호. 짝 종류 | 말한 단위 | 센 단위 | 파일 | 첫 오류 */
const MATRIX = `
verbatim utf-8 utf-16 english (8,1) TS2300
verbatim utf-16 utf-8 english (8,1) TS2300
atom utf-8 utf-16 english (8,1) TS2300
atom utf-16 utf-8 english (8,1) TS2300
verbatim utf-8 utf-16 korean (1,1) TS18069
verbatim utf-16 utf-8 korean (1,1) TS18069
atom utf-8 utf-16 korean (1,1) TS18069
atom utf-16 utf-8 korean (1,1) TS18069
verbatim utf-8 utf-16 comment (1,1) TS18069
verbatim utf-16 utf-8 comment (1,1) TS18073
atom utf-8 utf-16 comment (1,1) TS18069
atom utf-16 utf-8 comment (7,9) TS2300
`;

test.describe("도판의 계산", () => {
  test("네 가지 짝의 자리가 실험 출력과 같다", () => {
    for (const path of PATHS) {
      expect(path.output.split("\n")[0]).toBe(PATH_OUTPUT[path.id]);
      expect(path.output).toContain(`:${path.reported.line}:${path.reported.column} `);
    }
    expect([FOUND, TRUE_SPOT].map(inWords)).toEqual(["4행 14열", "10행 1열"]);
  });

  test("짚은 글자는 제자리에서만 submit 이고, 짝이 없을 때의 원본 4행은 비어 있다", () => {
    const lines = ORIGINAL.split("\n");
    const pointed = PATHS.map(({ reported, length }) => cut(lines[reported.line - 1], reported, length)[1]);
    expect(pointed).toEqual(["submit", "", '반가워요"', ""]);
    expect(lines[FOUND.line - 1]).toBe("");
  });

  test("실은 짝이 가리키는 줄로 가고, 거절되면 모두 끊긴다", () => {
    expect(threadsOf("matched").map(({ from, to }) => [from, to])).toEqual([[2, 5], [3, 7], [4, 10], [5, 11]]);
    expect(threadsOf("none")).toEqual([{ from: 4, to: 4, isMain: true }]);
    // 둘째 submit 은 실험에서 10행 4열로 나왔다
    expect(threadsOf("atom").slice(2).map(({ to }) => to)).toEqual([7, 10]);
    expect(threadsOf("verbatim").every(({ to }) => to === null)).toBe(true);
  });

  test("열두 칸이 실험 출력과 같다", () => {
    const lines = TRIALS.map(({ file, mix, kind, output }) => {
      const [, spot, code] = /^messages\.toml(\(\d+,\d+\)): error (TS\d+)/.exec(output)!;
      return `${kind} ${mix.says.toLowerCase()} ${mix.counts.toLowerCase()} ${file.id} ${spot} ${code}`;
    });
    expect([...lines].sort()).toEqual(MATRIX.trim().split("\n").sort());
    for (const { file, outcome } of TRIALS) if (file.id === "english") expect(outcome).toBe("right");
    expect(TRIALS.filter(({ outcome }) => outcome === "wrong").map(({ key }) => key)).toEqual(["comment-says16-atom"]);
  });

  test("칸 수는 진짜 UTF-8 바이트와 UTF-16 길이이고, 틀린 자리는 그 차이만큼 밀렸다", () => {
    for (const char of ["a", "é", "장", "😀"]) expect(bytesOf(char)).toBe(Buffer.byteLength(char));
    for (const { firstLine } of FILES) expect(rulerOf(firstLine)).toMatchObject({ utf8: Buffer.byteLength(firstLine), utf16: firstLine.length });
    const wrong = TRIALS.find(({ outcome }) => outcome === "wrong")!;
    const { utf8, utf16 } = rulerOf(wrong.file.firstLine);
    expect(utf8 - utf16).toBe(8);
    expect(wrong.column).toBe(1 + utf8 - utf16);
  });
});

test.describe("도판", () => {
  test("키보드로 네 가지 짝을 고르면 짚은 줄, 출력, 설명이 함께 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: PATH });
    await lab.getByRole("radio", { name: PATHS[0].name, exact: true }).focus();
    for (const [i, path] of PATHS.entries()) {
      if (i > 0) await page.keyboard.press("ArrowRight");
      await expect(lab.getByRole("radio", { name: path.name, exact: true })).toBeChecked();
      await expect(lab.getByRole("status")).toHaveText(path.explain);
      await expect(lab.getByRole("region", { name: "tsc 출력" })).toHaveText(path.output);
      const marked = lab.locator("[data-sheet='original'] li[data-here]");
      await expect(marked).toHaveCount(path.id === "verbatim" ? 0 : 1);
      if (path.id !== "verbatim") expect(await marked.evaluate((li) => [...li.parentElement!.children].indexOf(li) + 1)).toBe(path.reported.line);
      await expect(lab.locator("[data-sheet='virtual'] mark")).toHaveText("submit");
    }
    diag.assertClean("오류가 돌아가는 줄 도판");
  });

  test("넓은 화면에서 실의 양 끝이 짚은 줄의 가운데에 닿는다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: PATH });
    for (const id of ["matched", "none", "atom"] as const) {
      await lab.getByRole("radio", { name: PATHS.find((path) => path.id === id)!.name, exact: true }).check({ force: true });
      const gaps = await lab.evaluate((el) => {
        const path = el.querySelector<SVGPathElement>("path[data-main]")!;
        const toScreen = (length: number) => path.getPointAtLength(length).matrixTransform(path.getScreenCTM()!).y;
        const rowY = (sheet: string) => { const box = el.querySelector(`[data-sheet='${sheet}'] li[data-here]`)!.getBoundingClientRect(); return box.top + box.height / 2; };
        return [toScreen(0) - rowY("virtual"), toScreen(path.getTotalLength()) - rowY("original")].map(Math.abs);
      });
      expect(Math.max(...gaps), id).toBeLessThan(2);
    }
  });

  test("키보드로 열두 칸을 모두 옮겨 다니며 결과를 본다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: UNITS });
    await expect(lab.getByRole("radio", { name: trialName(TRIALS[11]) })).toBeChecked();
    await lab.getByRole("radio", { name: trialName(TRIALS[11]) }).focus();
    for (const trial of TRIALS) {
      await page.keyboard.press("ArrowRight");
      await expect(lab.getByRole("radio", { name: trialName(trial) })).toBeChecked();
      await expect(lab.getByRole("status")).toHaveText(trial.explain);
      await expect(lab.getByRole("region", { name: "tsc 출력" })).toHaveText(trial.output);
      await expect(lab.locator(".tsm-pointed mark")).toHaveCount(trial.column === null ? 0 : 1);
      const { utf8, utf16 } = rulerOf(trial.file.firstLine);
      await expect(lab.locator(".tsm-ticks[data-unit='utf8'] i")).toHaveCount(utf8);
      await expect(lab.locator(".tsm-ticks[data-unit='utf16'] i")).toHaveCount(utf16);
    }
    diag.assertClean("열두 가지 결과판");
  });
});

test.describe("화면", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        const fits = async (label: string) => expect(await horizontalOverflow(page), label).toEqual({ overflow: 0, culprits: [] });
        await fits("처음");
        expect(await seriousA11yViolations(page)).toEqual([]);
        const path = page.getByRole("figure", { name: PATH });
        for (const { name } of PATHS) {
          await path.getByRole("radio", { name, exact: true }).check({ force: true });
          await fits(name);
          // 짚은 글자가 옆으로 밀지 않아도 보인다
          expect(await path.locator("mark").evaluateAll((marks) => marks.filter((mark) => mark.getBoundingClientRect().right > mark.closest(".tsm-scroll")!.getBoundingClientRect().right + 1).map((mark) => mark.textContent)), name).toEqual([]);
        }
        const units = page.getByRole("figure", { name: UNITS });
        for (const trial of TRIALS) {
          await units.getByRole("radio", { name: trialName(trial) }).check({ force: true });
          await fits(trial.key);
          expect(await units.locator(".tsm-cell, .tsm-kind, .tsm-mix").evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent)), trial.key).toEqual([]);
        }
        expect(await seriousA11yViolations(page)).toEqual([]);
        expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
      });
    }
  }
});

test.describe("글", () => {
  test("일부러 만든 버그라는 것, 하지 않은 것, 원문 링크가 있다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const text of ["제가 일부러 넣은 버그예요", "돌려 보지 않았어요", "차이라고 할 수 없어요", "ERR_MODULE_NOT_FOUND", "TS18068"]) await expect(prose).toContainText(text);
    await expect(prose.locator('a[href="https://www.typescriptlang.org/docs/handbook/content-mappers/introduction.html"]').first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    const logo = prose.getByRole("img", { name: "TypeScript 로고" });
    await logo.scrollIntoViewIfNeeded();
    expect(await logo.evaluate((img: HTMLImageElement) => [img.naturalWidth > 0, img.width === img.height])).toEqual([true, true]);
  });

  test("언급한 글, 지식 그래프, 사이트맵, RSS에 나온다", async ({ page, request }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.draft).toBe(false);
    const doc = { kind: "post" as const, slug: SLUG, title: post.title, summary: "", href: POST, terms: post.tags };
    expect(topicsFor(doc).map(({ id }) => id)).toContain("typescript");
    expect(buildGraph([doc]).nodes.map(({ id }) => id)).toContain(`post:${SLUG}`);
    await page.goto("/blog/agent-skill-safety-checklist");
    await expect(page.getByRole("region", { name: "이 글을 언급한 글" }).locator(`a[href="${POST}"]`)).toHaveCount(1);
    await page.goto("/graph");
    await expect(page.locator(`section[aria-labelledby=graph-index] a[href="${POST}"]`)).toHaveCount(1);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    // 리더에서는 도판 대신 같은 값의 표를 준다
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [PATH_NOTE, UNITS_NOTE, ...PATHS.map(({ explain }) => explain), `${OUTCOMES.wrong}, (7,9) TS2300`]) expect(item).toContain(text);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림과 글만으로 두 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const path = page.getByRole("figure", { name: PATH });
    await expect(path.locator("[data-sheet='original'] mark")).toHaveText("submit");
    await expect(path.getByRole("radio")).toHaveCount(0);
    for (const { explain } of PATHS.slice(1)) await expect(path.locator("noscript ul")).toContainText(explain);
    const units = page.getByRole("figure", { name: UNITS });
    await expect(units.locator(".tsm-cell")).toHaveCount(TRIALS.length);
    await expect(units.getByRole("radio")).toHaveCount(0);
    await expect(units.getByRole("status")).toHaveText(TRIALS[11].explain);
    await expect(units.locator("noscript p")).toContainText(BOARD_SUMMARY);
    const count = (id: string, outcome: string) => TRIALS.filter((trial) => trial.file.id === id && trial.outcome === outcome).length;
    expect([count("english", "right"), count("korean", "refused"), count("comment", "refused"), count("comment", "wrong")]).toEqual([4, 4, 3, 1]);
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
  for (const marker of ["매퍼가 건넨 위치 짝", "이 파일의 첫 줄은 몇 칸일까요?"]) {
    expect(other).not.toContain(marker);
    const holders = own.filter((body) => body.includes(marker));
    expect(holders.length, marker).toBeGreaterThan(0);
    for (const body of holders) {
      test.info().annotations.push({ type: "gzip", description: `${marker}: ${gzipSync(body).length}바이트` });
      expect(gzipSync(body).length, marker).toBeLessThanOrEqual(10 * 1024);
    }
  }
});
