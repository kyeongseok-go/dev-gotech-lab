/** uv 0.14 캐시 해설 글: 버전을 올릴 때 창고에 더해지는 양, 파일 하나를 고쳤을 때 번지는 범위 */
import { gzipSync } from "node:zlib";
import { buildGraph, topicsFor } from "../src/lib/graph/build-graph";
import { explainRipple, METHODS, PLACE_WORDS, RECOVERIES, type RippleState, rippleScene, UV_VERSIONS, WAYS } from "../src/lib/uv-ripple";
import { explainShelf, PACKAGES, SHELF_NOTE, shelves } from "../src/lib/uv-shelf";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "uv-content-addressed-cache-explained";
const POST = `/blog/${SLUG}`;
const SHELF = "버전을 올리면 창고에 무엇이 더해지는지 보기";
const RIPPLE = "파일 하나를 고치면 어디까지 번지는지 보기";

/** 원고와 함께 만든 도판 설계(figure.md)의 표 */
const SHELF_TABLE = `
transformers | 5.27.0 → 5.27.1 | 55.77 | 55.77 | 111.55 | 57.03 | 1.26 | 2,990 | 2,927
openai | 3.76.0 → 3.76.1 | 10.95 | 10.94 | 21.91 | 11.98 | 1.04 | 2,385 | 1,216
fastapi | 0.168.3 → 0.168.4 | 0.96 | 0.96 | 1.91 | 1.28 | 0.33 | 71 | 33
django | 6.0.11 → 6.1.4 | 23.61 | 23.60 | 47.46 | 32.13 | 8.52 | 3,697 | 2,186
pandas | 3.1.1 → 3.1.2 | 42.98 | 42.98 | 85.97 | 62.70 | 19.73 | 1,558 | 1,198
botocore | 1.45.7 → 1.45.8 | 22.39 | 22.26 | 44.80 | 40.30 | 18.04 | 2,113 | 429
streamlit | 1.68.0 → 1.69.0 | 32.69 | 32.69 | 65.91 | 59.88 | 27.20 | 881 | 439
ruff | 0.17.7 → 0.17.8 | 24.18 | 24.18 | 48.23 | 48.23 | 24.05 | 9 | 1
`;

/** 실험 출력(lab/02_edit.out) 그대로 */
const EDIT_OUTPUT = `
0.13 clone 제자리 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.13 clone 새파일 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.13 hardlink 제자리 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 바뀜 | 새 환경 beta 그대로
0.13 hardlink 새파일 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.13 copy 제자리 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.13 copy 새파일 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.14 clone 제자리 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.14 clone 새파일 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.14 hardlink 제자리 | 고친 alpha 바뀜 | 같은 환경 beta 바뀜 | 새 환경 alpha 바뀜 | 새 환경 beta 바뀜
0.14 hardlink 새파일 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.14 copy 제자리 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
0.14 copy 새파일 | 고친 alpha 바뀜 | 같은 환경 beta 그대로 | 새 환경 alpha 그대로 | 새 환경 beta 그대로
`;

/** 실험 출력(lab/07_recover.out)에서 도판에 쓰는 네 가지 */
const RECOVER_OUTPUT = `
0.13 재설치 | 새로 깐 alpha 아직 바뀐 채 | 새로 깐 beta 원래대로
0.13 고친패키지만지우기 | 새로 깐 alpha 원래대로 | 새로 깐 beta 원래대로
0.13 둘다지우기 | 새로 깐 alpha 원래대로 | 새로 깐 beta 원래대로
0.13 캐시전체지우기 | 새로 깐 alpha 원래대로 | 새로 깐 beta 원래대로
0.14 재설치 | 새로 깐 alpha 아직 바뀐 채 | 새로 깐 beta 아직 바뀐 채
0.14 고친패키지만지우기 | 새로 깐 alpha 아직 바뀐 채 | 새로 깐 beta 아직 바뀐 채
0.14 둘다지우기 | 새로 깐 alpha 아직 바뀐 채 | 새로 깐 beta 아직 바뀐 채
0.14 캐시전체지우기 | 새로 깐 alpha 원래대로 | 새로 깐 beta 원래대로
`;

const EDITED: RippleState = { version: "0.14.0", method: "hardlink", way: "in-place", isEdited: true, recovery: null };
const short = (version: string) => version.split(".").slice(0, 2).join(".");

test.describe("창고 선반의 계산", () => {
  test("여덟 패키지의 값이 도판 설계의 표와 같다", () => {
    const rows = PACKAGES.map(({ name, from, to, first, both, added, files, shared }) =>
      [name, `${from} → ${to}`, ...first.map((mb) => mb.toFixed(2)), ...both.map((mb) => mb.toFixed(2)), added.toFixed(2), files.toLocaleString("en-US"), shared.toLocaleString("en-US")].join(" | "));
    expect(rows.join("\n")).toBe(SHELF_TABLE.trim());
  });

  test("두 선반은 0.13.17에 두 버전을 깐 크기를 같은 자로 쓴다", () => {
    for (const pack of PACKAGES) {
      expect(shelves(pack, 0).map(({ boxes, total }) => [boxes.length, total])).toEqual([[0, 0], [0, 0]]);
      const [before, after] = shelves(pack, 2);
      const width = (shelf: typeof before) => shelf.boxes.reduce((sum, box) => sum + box.width, 0);
      expect(width(before)).toBeCloseTo(100, 6);
      // 더해진 양은 반올림 전 값으로 뺀 것이라 0.01MB 다를 수 있다
      expect(Math.abs(width(after) - (pack.both[1] / pack.both[0]) * 100)).toBeLessThan((0.011 / pack.both[0]) * 100);
    }
  });

  test("0.14.0에서만 이전 상자에 새 버전의 이름표가 하나 더 붙는다", () => {
    const [before, after] = shelves(PACKAGES[1], 2);
    expect(before.boxes.map(({ tags }) => tags)).toEqual([["3.76.0"], ["3.76.1"]]);
    expect(after.boxes.map(({ tags }) => tags)).toEqual([["3.76.0", "3.76.1"], ["3.76.1"]]);
    for (const shelf of shelves(PACKAGES[1], 1)) expect(shelf.boxes.map(({ tags }) => tags)).toEqual([["3.76.0"]]);
  });

  test("설명은 더해진 양과 이미 있던 파일 수를 말하고, 나머지가 모두 바뀌었다고 하지 않는다", () => {
    const openai = PACKAGES.find(({ name }) => name === "openai")!;
    expect(explainShelf(openai, 2)).toContain("새 버전의 파일 2,385개 중 1,216개는 이미 있던 파일이에요.");
    expect(explainShelf(openai, 2)).toContain("1.04MB");
    expect(explainShelf(openai, 1)).toContain("거의 같아요");
    expect(explainShelf(PACKAGES.find(({ name }) => name === "ruff")!, 2)).toContain("0.14.0도");
    for (const pack of PACKAGES) expect(explainShelf(pack, 2)).not.toMatch(/개가 바뀌|개는 바뀌/);
  });
});

test.describe("번지는 범위의 계산", () => {
  test("고친 뒤 네 자리의 상태가 실험 출력과 같다", () => {
    const lines = UV_VERSIONS.flatMap((version) => (["clone", "hardlink", "copy"] as const).flatMap((method) => (["in-place", "swap"] as const).map((way) => {
      const { places } = rippleScene({ version, method, way, isEdited: true, recovery: null });
      const word = (id: string) => (places.find((place) => place.id === id)!.isChanged ? "바뀜" : "그대로");
      return `${short(version)} ${method} ${way === "swap" ? "새파일" : "제자리"} | 고친 alpha ${word("now-alpha")} | 같은 환경 beta ${word("now-beta")} | 새 환경 alpha ${word("new-alpha")} | 새 환경 beta ${word("new-beta")}`;
    })));
    expect(lines.join("\n")).toBe(EDIT_OUTPUT.trim());
  });

  test("되돌리기 네 가지의 결과가 실험 출력과 같다", () => {
    const names = { reinstall: "재설치", "clean-alpha": "고친패키지만지우기", "clean-both": "둘다지우기", "clean-all": "캐시전체지우기" };
    const lines = UV_VERSIONS.flatMap((version) => RECOVERIES.map(({ value }) => {
      const { places } = rippleScene({ ...EDITED, version, recovery: value });
      const word = (id: string) => (places.find((place) => place.id === id)!.isChanged ? "아직 바뀐 채" : "원래대로");
      return `${short(version)} ${names[value]} | 새로 깐 alpha ${word("new-alpha")} | 새로 깐 beta ${word("new-beta")}`;
    }));
    expect(lines.join("\n")).toBe(RECOVER_OUTPUT.trim());
  });

  test("창고의 상자는 0.13.17에서 둘, 0.14.0에서 하나이고, 하드링크만 끈으로 잇는다", () => {
    const fresh = (version: RippleState["version"], method: RippleState["method"]) => rippleScene({ version, method, way: "in-place", isEdited: false, recovery: null });
    expect(fresh("0.13.17", "hardlink").boxes.map(({ id }) => id)).toEqual(["alpha", "beta"]);
    expect(fresh("0.14.0", "hardlink").boxes.map(({ id }) => id)).toEqual(["shared"]);
    expect(fresh("0.14.0", "hardlink").places.map(({ holds }) => holds)).toEqual(["shared", "shared", "shared", "shared"]);
    for (const method of ["clone", "copy"] as const) expect(fresh("0.14.0", method).places.every(({ holds }) => holds === "own")).toBe(true);
    expect(fresh("0.14.0", "hardlink").places.some(({ isChanged }) => isChanged)).toBe(false);
  });

  test("새 파일로 바꿔치기하면 고친 이름표만 자기 상자로 옮겨 간다", () => {
    const { places, boxes } = rippleScene({ ...EDITED, way: "swap" });
    expect(places.map(({ holds }) => holds)).toEqual(["own", "shared", "shared", "shared"]);
    expect(boxes[0].isChanged).toBe(false);
  });

  test("창고를 전부 비우면 고친 환경만 예전 상자를 쥐고 있다", () => {
    const { places, boxes } = rippleScene({ ...EDITED, recovery: "clean-all" });
    expect(places.map(({ holds }) => holds)).toEqual(["leftover", "leftover", "shared", "shared"]);
    expect(places.map(({ isChanged }) => isChanged)).toEqual([true, true, false, false]);
    expect(boxes).toEqual([{ id: "shared", isChanged: false }]);
  });

  test("재지 않은 되돌리기는 계산하지 않고 알린다", () => {
    for (const state of [{ method: "clone" }, { method: "copy" }, { way: "swap" }, { isEdited: false }] as const) {
      expect(() => rippleScene({ ...EDITED, ...state, recovery: "reinstall" })).toThrow(/재지 않은/);
    }
  });

  test("상태별 설명이 도판 설계의 문장과 같다", () => {
    expect(explainRipple(EDITED)).toBe("alpha만 고쳤는데 네 자리가 모두 바뀌었어요. 네 이름표가 같은 파일을 가리키거든요.");
    expect(explainRipple({ ...EDITED, way: "swap" })).toBe("alpha의 이름표가 새 파일로 옮겨 갔어요. 나머지는 예전 파일을 그대로 써요.");
  });
});

test.describe("창고 선반 도판", () => {
  test("키보드만으로 패키지를 고르고 두 버전을 차례로 깐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: SHELF });
    const status = lab.getByRole("status");
    const older = lab.getByRole("button", { name: "이전 버전 깔기" });
    const newer = lab.getByRole("button", { name: "새 버전 깔기" });
    const reset = lab.getByRole("button", { name: "처음으로" });
    const pick = lab.getByRole("group", { name: "패키지" });
    await expect(pick.getByRole("radio", { name: "openai" })).toBeChecked();
    await pick.getByRole("radio", { name: PACKAGES[0].name }).focus();
    await page.keyboard.press("Space");
    for (const [i, pack] of PACKAGES.entries()) {
      if (i > 0) await page.keyboard.press("ArrowRight");
      await expect(pick.getByRole("radio", { name: pack.name })).toBeChecked();
      await expect(status).toHaveText(explainShelf(pack, 0));
      await expect(newer).toHaveAttribute("aria-disabled", "true");
      await newer.press("Enter");
      await expect(status).toHaveText(explainShelf(pack, 0));
      await older.press("Enter");
      await expect(status).toHaveText(explainShelf(pack, 1));
      await newer.press("Enter");
      await expect(newer).toBeFocused();
      await expect(status).toHaveText(explainShelf(pack, 2));
      await expect(lab.locator("[data-shelf='0.13.17'] .uv-box")).toHaveCount(2);
      await expect(lab.locator("[data-shelf='0.14.0'] [data-shared]")).toHaveCount(1);
      await reset.press("Enter");
      await expect(status).toHaveText(explainShelf(pack, 0));
      await expect(lab.locator(".uv-box")).toHaveCount(0);
      await pick.getByRole("radio", { name: pack.name }).focus();
    }
    diag.assertClean("창고 선반 도판");
  });

  test("상자의 폭이 실제 비율과 같고, 잰 조건과 여덟 줄 표가 있다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: SHELF });
    const widths = await lab.locator(".uv-box").evaluateAll((all) => all.map((el) => (el as HTMLElement).offsetWidth / el.parentElement!.clientWidth));
    const wanted = shelves(PACKAGES[1], 2).flatMap(({ boxes }) => boxes.map(({ width }) => width / 100));
    for (const [i, width] of wanted.entries()) expect(Math.abs(widths[i] - width)).toBeLessThan(0.01);
    await expect(lab.getByText(SHELF_NOTE)).toBeVisible();
    await lab.getByText("여덟 패키지를 표로 보기").click();
    await expect(lab.locator("details tbody tr")).toHaveCount(PACKAGES.length);
  });
});

test.describe("번지는 범위 도판", () => {
  test("키보드만으로 열두 조합을 고치면 네 자리의 글자가 계산과 같다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: RIPPLE });
    const status = lab.getByRole("status");
    const edit = lab.getByRole("button", { name: "alpha의 파일 고치기" });
    for (const version of UV_VERSIONS) for (const { value: method, name } of METHODS) for (const { value: way, name: wayName } of WAYS) {
      for (const radio of [version, name, wayName]) {
        await lab.getByRole("radio", { name: radio, exact: true }).focus();
        await page.keyboard.press("Space");
      }
      const state: RippleState = { version, method, way, isEdited: false, recovery: null };
      await expect(status).toHaveText(explainRipple(state));
      await edit.press("Enter");
      await expect(status).toHaveText(explainRipple({ ...state, isEdited: true }));
      for (const place of rippleScene({ ...state, isEdited: true }).places) {
        await expect(lab.locator(`[data-place='${place.id}'] .uv-word`)).toHaveText(place.isChanged ? PLACE_WORDS.changed : PLACE_WORDS.kept);
      }
      const isMeasured = method === "hardlink" && way === "in-place";
      await expect(lab.getByRole("group", { name: "되돌리는 방법" })).toHaveCount(isMeasured ? 1 : 0);
      await lab.getByRole("button", { name: "고치기 전으로" }).press("Enter");
      await expect(status).toHaveText(explainRipple(state));
    }
    diag.assertClean("번지는 범위 도판");
  });

  test("되돌리는 방법을 고르면 다시 깐 두 자리의 결과가 나온다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: RIPPLE });
    for (const version of UV_VERSIONS) {
      await lab.getByRole("radio", { name: version }).focus();
      await page.keyboard.press("Space");
      await lab.getByRole("button", { name: "alpha의 파일 고치기" }).press("Enter");
      for (const { value, name } of RECOVERIES) {
        await lab.getByRole("radio", { name, exact: true }).focus();
        await page.keyboard.press("Space");
        const state = { ...EDITED, version, recovery: value };
        await expect(lab.getByRole("status")).toHaveText(explainRipple(state));
        for (const id of ["new-alpha", "new-beta"]) {
          const isChanged = rippleScene(state).places.find((place) => place.id === id)!.isChanged;
          await expect(lab.locator(`[data-place='${id}'] .uv-word`)).toHaveText(isChanged ? PLACE_WORDS.stillChanged : PLACE_WORDS.restored);
        }
      }
    }
  });

  test("움직임을 줄이면 바로 끝난 상태가 된다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const counts: number[] = [];
      for (const [name, button] of [[SHELF, "처음으로"], [SHELF, "이전 버전 깔기"], [RIPPLE, "alpha의 파일 고치기"]]) {
        const lab = page.getByRole("figure", { name });
        await lab.scrollIntoViewIfNeeded();
        counts.push(await lab.evaluate(async (el, label) => {
          [...el.querySelectorAll("button")].find((b) => b.textContent === label)?.click();
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          return el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a instanceof CSSAnimation).length;
        }, button));
      }
      return counts;
    };
    const [, box, wave] = await running("no-preference");
    expect(box).toBeGreaterThan(0);
    expect(wave).toBeGreaterThan(0);
    expect(await running("reduce")).toEqual([0, 0, 0]);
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
        const shelf = page.getByRole("figure", { name: SHELF });
        for (const { name } of PACKAGES) {
          await shelf.getByRole("radio", { name }).check({ force: true });
          await shelf.getByRole("button", { name: "이전 버전 깔기" }).click();
          await shelf.getByRole("button", { name: "새 버전 깔기" }).click();
          expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
          // 이름표가 서로 겹치거나 선반 밖으로 나가지 않는다
          expect(await shelf.locator(".uv-rack").evaluateAll((racks) => racks.flatMap((rack) => {
            const edge = rack.getBoundingClientRect();
            const tags = [...rack.querySelectorAll(".uv-tag")].map((tag) => tag.getBoundingClientRect());
            const meets = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            return tags.filter((tag, i) => tag.right > edge.right + 1 || tag.left < edge.left - 1 || tags.slice(0, i).some((other) => meets(tag, other))).map((tag) => `${tag.left}~${tag.right}`);
          })), name).toEqual([]);
        }
        await shelf.getByText("여덟 패키지를 표로 보기").click();
        const ripple = page.getByRole("figure", { name: RIPPLE });
        await ripple.getByRole("button", { name: "alpha의 파일 고치기" }).click();
        await ripple.getByRole("radio", { name: RECOVERIES.at(-1)!.name, exact: true }).check({ force: true });
        await check();
      });
    }
  }
});

test.describe("글", () => {
  test("원문 링크와 재지 않은 것이 있고 초안의 흔적은 없다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const text of ["(MB)", "427.8", "313.5", "uv cache clean", "돌려 보지 않았어요"]) await expect(prose).toContainText(text);
    await expect(prose.locator('a[href="https://github.com/astral-sh/uv/releases/tag/0.14.0"]').first()).toBeVisible();
    await expect(prose).not.toContainText("**");
  });

  test("언급한 글, 지식 그래프, 사이트맵, RSS에 나온다", async ({ page, request }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    const doc = { kind: "post" as const, slug: SLUG, title: post.title, summary: "", href: POST, terms: post.tags };
    expect(topicsFor(doc).map(({ id }) => id)).toContain("python");
    expect(buildGraph([doc]).nodes.map(({ id }) => id)).toContain(`post:${SLUG}`);
    // 본문에서 가리킨 글에는 이 글이 "언급한 글"로 나온다
    expect(post.links).toContain("agent-skill-safety-checklist");
    await page.goto("/blog/agent-skill-safety-checklist");
    await expect(page.getByRole("region", { name: "이 글을 언급한 글" }).locator(`a[href="${POST}"]`)).toHaveCount(1);
    await page.goto("/graph");
    await expect(page.locator(`section[aria-labelledby=graph-index] a[href="${POST}"]`)).toHaveCount(1);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    // 리더에서는 도판 대신 같은 값의 표를 준다
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain(SHELF_NOTE);
    for (const { name, from, to } of PACKAGES) expect(item).toContain(`<td>${name} ${from} → ${to}</td>`);
    for (const { name } of RECOVERIES) expect(item).toContain(name);
    expect(item).toContain(explainRipple(EDITED));
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림과 글만으로 두 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const shelf = page.getByRole("figure", { name: SHELF });
    await expect(shelf.getByRole("status")).toHaveText(explainShelf(PACKAGES[1], 2));
    await expect(shelf.locator(".uv-box").first()).toBeVisible();
    await expect(shelf.getByRole("button")).toHaveCount(0);
    const ripple = page.getByRole("figure", { name: RIPPLE });
    await expect(ripple.locator("svg").first()).toBeVisible();
    await expect(ripple.getByRole("radio")).toHaveCount(0);
    await expect(ripple.locator("noscript p")).toContainText(explainRipple(EDITED));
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
  for (const marker of ["여덟 패키지를 표로 보기", "alpha의 파일 고치기"]) {
    expect(other).not.toContain(marker);
    const holders = own.filter((body) => body.includes(marker));
    expect(holders.length, marker).toBeGreaterThan(0);
    for (const body of holders) expect(gzipSync(body).length, marker).toBeLessThanOrEqual(10 * 1024);
  }
});
