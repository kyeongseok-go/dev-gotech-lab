/** 에이전트 수 해설 글: 일의 종류와 개수를 바꾸는 모형 도판 */
import { AGENT_COUNTS, BRIEF_COUNTS, detailOf, FIRST_AGENTS, headlineOf, MAX_AGENTS, MODEL_LIMIT, MODEL_NOTICE, split, TIME_AXIS, TOKEN_AXIS, WORKS } from "../src/lib/agent-split";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/do-more-agents-help-explained";
const LAB = "일의 종류와 에이전트 수에 따른 시간과 토큰 모형";

/** 설계 표를 그대로 옮긴 것: 종류, 개수, 분, 토큰 배수, 설명 */
const EXPECTED: readonly [string, number, number, string, string][] = [
  ["넓게 찾기", 1, 60, "1.0", "하나가 하면 60분이에요. 이 값을 기준으로 견줘요."],
  ["넓게 찾기", 2, 34, "1.5", "2개면 약 34분이에요. 하나보다 26분 빨라요. 토큰은 1.5배예요."],
  ["넓게 찾기", 3, 26, "2.0", "3개면 약 26분이에요. 하나보다 34분 빨라요. 2개일 때보다 8분 줄었어요. 토큰은 2.0배예요."],
  ["넓게 찾기", 4, 23, "2.5", "4개면 약 23분이에요. 하나보다 37분 빨라요. 3개일 때보다 3분 줄었어요. 토큰은 2.5배예요."],
  ["넓게 찾기", 5, 21, "3.0", "5개면 약 21분이에요. 하나보다 39분 빨라요. 4개일 때보다 2분 줄었어요. 토큰은 3.0배예요."],
  ["넓게 찾기", 6, 20, "3.5", "6개면 약 20분이에요. 하나보다 40분 빨라요. 5개일 때보다 1분 줄었어요. 토큰은 3.5배예요."],
  ["넓게 찾기", 7, 20, "4.0", "7개면 약 20분이에요. 하나보다 40분 빨라요. 6개일 때와 거의 같아요. 토큰은 4.0배예요."],
  ["넓게 찾기", 8, 20, "4.5", "8개면 약 20분이에요. 하나보다 40분 빨라요. 7개일 때와 거의 같아요. 토큰은 4.5배예요."],
  ["반쯤 나뉘는 일", 1, 60, "1.0", "하나가 하면 60분이에요. 이 값을 기준으로 견줘요."],
  ["반쯤 나뉘는 일", 2, 47, "1.7", "2개면 약 47분이에요. 하나보다 13분 빨라요. 토큰은 1.7배예요."],
  ["반쯤 나뉘는 일", 3, 44, "2.4", "3개면 약 44분이에요. 하나보다 16분 빨라요. 2개일 때보다 3분 줄었어요. 토큰은 2.4배예요."],
  ["반쯤 나뉘는 일", 4, 44, "3.1", "4개면 약 44분이에요. 하나보다 16분 빨라요. 3개일 때와 거의 같아요. 토큰은 3.1배예요."],
  ["반쯤 나뉘는 일", 5, 44, "3.8", "5개면 약 44분이에요. 하나보다 16분 빨라요. 4개일 때와 거의 같아요. 토큰은 3.8배예요."],
  ["반쯤 나뉘는 일", 6, 45, "4.5", "6개면 약 45분이에요. 하나보다 15분 빨라요. 5개일 때보다 1분 늘었어요. 토큰은 4.5배예요."],
  ["반쯤 나뉘는 일", 7, 46, "5.2", "7개면 약 46분이에요. 하나보다 14분 빨라요. 6개일 때보다 1분 늘었어요. 토큰은 5.2배예요."],
  ["반쯤 나뉘는 일", 8, 48, "5.9", "8개면 약 48분이에요. 하나보다 12분 빨라요. 7개일 때보다 2분 늘었어요. 토큰은 5.9배예요."],
  ["차례로 이어지는 일", 1, 60, "1.0", "하나가 하면 60분이에요. 이 값을 기준으로 견줘요."],
  ["차례로 이어지는 일", 2, 60, "1.9", "2개면 약 60분이에요. 하나와 같아요. 토큰은 1.9배예요."],
  ["차례로 이어지는 일", 3, 62, "2.8", "3개면 약 62분이에요. 하나보다 2분 느려요. 2개일 때보다 2분 늘었어요. 토큰은 2.8배예요."],
  ["차례로 이어지는 일", 4, 65, "3.7", "4개면 약 65분이에요. 하나보다 5분 느려요. 3개일 때보다 3분 늘었어요. 토큰은 3.7배예요."],
  ["차례로 이어지는 일", 5, 67, "4.6", "5개면 약 67분이에요. 하나보다 7분 느려요. 4개일 때보다 2분 늘었어요. 토큰은 4.6배예요."],
  ["차례로 이어지는 일", 6, 70, "5.5", "6개면 약 70분이에요. 하나보다 10분 느려요. 5개일 때보다 3분 늘었어요. 토큰은 5.5배예요."],
  ["차례로 이어지는 일", 7, 73, "6.4", "7개면 약 73분이에요. 하나보다 13분 느려요. 6개일 때보다 3분 늘었어요. 토큰은 6.4배예요."],
  ["차례로 이어지는 일", 8, 76, "7.3", "8개면 약 76분이에요. 하나보다 16분 느려요. 7개일 때보다 3분 늘었어요. 토큰은 7.3배예요."],
];

test.describe("모형 계산", () => {
  test("24가지 상태의 시간, 토큰, 설명이 설계 표와 같다", () => {
    const actual = WORKS.flatMap((work) => AGENT_COUNTS.map((n) => {
      const { minutes, tokens } = split(work, n);
      return [work.name, n, minutes, tokens.toFixed(1), detailOf(work, n)];
    }));
    expect(actual).toEqual(EXPECTED);
  });

  test("하나일 때는 모두 60분이고, 모든 값이 고정한 축 안에 든다", () => {
    for (const work of WORKS) {
      expect(split(work, 1)).toMatchObject({ total: 60, tokens: 1 });
      expect(headlineOf(work, 1)).toBe("아직 나누지 않았어요");
      for (const n of AGENT_COUNTS) {
        expect(split(work, n).total).toBeLessThanOrEqual(TIME_AXIS);
        expect(split(work, n).tokens).toBeLessThanOrEqual(TOKEN_AXIS);
      }
    }
  });

  test("본문이 도판을 두고 한 말이 계산과 맞다", () => {
    const [wide, , chained] = WORKS;
    const minutesOf = (n: number) => split(wide, n).minutes;
    expect([minutesOf(6), minutesOf(7), minutesOf(8)]).toEqual([20, 20, 20]);
    expect([2, 3].map((n) => split(chained, n).minutes > 60)).toEqual([false, true]);
  });
});

test.describe("도판", () => {
  test("종류와 개수를 바꾸면 그림과 글이 함께 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const slider = lab.getByRole("slider", { name: "에이전트 수" });
    await expect(slider).toHaveValue(String(FIRST_AGENTS));
    for (const work of WORKS) {
      await lab.getByRole("radio", { name: work.name }).check({ force: true });
      await expect(lab).toContainText(`예: ${work.example}`);
      for (const n of AGENT_COUNTS) {
        await slider.fill(String(n));
        const { minutes, tokenText } = split(work, n);
        await expect(slider).toHaveAttribute("aria-valuetext", `에이전트 ${n}개, 약 ${minutes}분, 토큰 ${tokenText}`);
        await expect(lab.locator(".agent-result")).toHaveText(`${headlineOf(work, n)}${detailOf(work, n)}`);
        await expect(lab.locator(".agent-lane")).toHaveCount(MAX_AGENTS);
        await expect(lab.locator(".agent-lane[data-on]")).toHaveCount(n);
      }
    }
    diag.assertClean("에이전트 수 모형");
  });

  test("그려진 막대의 자리와 길이가 반올림하기 전 값과 같다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    for (const [work, n] of [[WORKS[0], 4], [WORKS[1], 3], [WORKS[2], 8]] as const) {
      await lab.getByRole("radio", { name: work.name }).check({ force: true });
      await lab.getByRole("slider").fill(String(n));
      await expect(lab.locator(".agent-lane[data-on]")).toHaveCount(n);
      const { share, total, tokens } = split(work, n);
      const drawn = await lab.evaluate((el) => {
        const track = el.querySelector(".agent-track")!.getBoundingClientRect();
        const ends = (selector: string) => { const box = el.querySelector(selector)!.getBoundingClientRect(); return [(box.left - track.left) / track.width, (box.right - track.left) / track.width]; };
        const bar = el.querySelector(".token-bar")!.getBoundingClientRect();
        const solo = el.querySelector(".agent-solo")!.getBoundingClientRect();
        return { share: ends('[data-kind="share"]'), merge: ends('[data-kind="merge"]'), token: el.querySelector(".token-fill")!.getBoundingClientRect().width / bar.width, solo: (solo.left - track.left) / track.width };
      });
      const near = (value: number, expected: number) => expect(Math.abs(value - expected)).toBeLessThan(0.006);
      near(drawn.share[0], work.serial / TIME_AXIS);
      near(drawn.share[1], (work.serial + share) / TIME_AXIS);
      near(drawn.merge[1], total / TIME_AXIS);
      near(drawn.token, tokens / TOKEN_AXIS);
      near(drawn.solo, 60 / TIME_AXIS);
    }
  });

  test("단추와 방향키로 바꾸고, 양 끝에서 멈춘다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const slider = lab.getByRole("slider");
    const add = lab.getByRole("button", { name: "에이전트 하나 더하기" });
    const remove = lab.getByRole("button", { name: "에이전트 하나 빼기" });
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue("5");
    await page.keyboard.press("End");
    await expect(slider).toHaveValue(String(MAX_AGENTS));
    await expect(add).toHaveAttribute("aria-disabled", "true");
    await add.press("Enter");
    await expect(slider).toHaveValue(String(MAX_AGENTS));
    await slider.focus();
    await page.keyboard.press("Home");
    await expect(remove).toHaveAttribute("aria-disabled", "true");
    await remove.press("Enter");
    await expect(slider).toHaveValue("1");
    await add.press("Enter");
    await expect(slider).toHaveValue("2");
    for (const button of [add, remove]) {
      const box = await button.boundingBox();
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
    await lab.getByRole("radio", { name: WORKS[0].name }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: WORKS[1].name })).toBeChecked();
  });

  test("화면 읽기에는 멈춘 뒤 마지막 상태만 한 번 알린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    const status = lab.getByRole("status");
    await expect(status).toBeEmpty();
    await status.evaluate((el) => {
      const said: string[] = [];
      Object.assign(window, { said });
      new MutationObserver(() => said.push(el.textContent ?? "")).observe(el, { childList: true, characterData: true, subtree: true });
    });
    await lab.getByRole("slider").focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    const last = `${headlineOf(WORKS[0], 7)}. ${detailOf(WORKS[0], 7)}`;
    await expect(status).toHaveText(last);
    expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual([last]);
  });

  test("기다리는 시간이 더 긴 에이전트만 졸고, 총괄은 졸지 않는다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.locator("[data-sleepy]")).toHaveCount(0);
    await lab.getByRole("radio", { name: WORKS[2].name }).check({ force: true });
    await expect(lab.locator(".agent-lane[data-on] [data-sleepy]")).toHaveCount(FIRST_AGENTS - 1);
    await expect(lab.locator("[data-lead][data-sleepy]")).toHaveCount(0);
  });

  test("움직임을 줄이면 막대가 바로 바뀐다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.getByRole("figure", { name: LAB }).evaluate(async (el) => {
        [...el.querySelectorAll<HTMLInputElement>("input[type=radio]")].at(-1)?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return [...el.querySelectorAll(".agent-board, .token-bar")].flatMap((part) => part.getAnimations({ subtree: true })).length;
      });
    };
    expect(await running("no-preference")).toBeGreaterThan(0);
    expect(await running("reduce")).toBe(0);
  });

  test("무엇을 골라도 도판 높이가 그대로다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: LAB });
      const heights = new Set<number>();
      for (const { name } of WORKS) for (const n of AGENT_COUNTS) {
        await lab.getByRole("radio", { name }).check({ force: true });
        await lab.getByRole("slider").fill(String(n));
        heights.add(await lab.evaluate((el) => Math.round(el.getBoundingClientRect().height)));
      }
      expect([...heights], `${width}px 도판 높이`).toHaveLength(1);
    }
  });

  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        const lab = page.getByRole("figure", { name: LAB });
        await expect(lab).toContainText(`${MODEL_NOTICE.strong} ${MODEL_NOTICE.rest}`);
        await lab.locator("details").evaluate((el: HTMLDetailsElement) => { el.open = true; });
        await lab.getByRole("radio", { name: WORKS[2].name }).check({ force: true });
        for (const n of [1, MAX_AGENTS]) {
          await lab.getByRole("slider").fill(String(n));
          expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
          expect(await lab.locator(".agent-table").last().evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
        }
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test("본문에 굵은 글씨 기호와 글쓴이용 메모가 남지 않는다", async ({ page }) => {
  await page.goto(POST);
  await expect(page.locator(".lab-prose")).not.toContainText("**");
  const html = await (await page.request.get(POST)).text();
  for (const memo of ["글쓴이 확인 필요", "도판 자리"]) expect(html).not.toContain(memo);
});

test("두 글이 본문에서 서로 이어진다", async ({ page }) => {
  await page.goto(POST);
  await page.locator(".lab-prose").getByRole("link", { name: "코드 검토 글" }).click();
  await expect(page).toHaveURL(/how-much-ai-code-to-review$/);
  await page.locator(".lab-prose").getByRole("link", { name: "에이전트 수를 다룬 글" }).click();
  await expect(page).toHaveURL(new RegExp(`${POST}$`));
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("조작은 사라지고 처음 상태, 짧은 표, 모형 알림이 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: LAB });
    await expect(lab.locator("fieldset")).toBeHidden();
    await expect(lab.locator(".agent-dial")).toBeHidden();
    await expect(lab.getByText("넓게 나뉘는 일을 에이전트 4개로 했을 때")).toBeVisible();
    await expect(lab.getByText(MODEL_NOTICE.strong)).toBeVisible();
    await expect(lab.getByText(MODEL_LIMIT)).toBeVisible();
    await expect(lab.locator(".agent-result")).toHaveText(`${headlineOf(WORKS[0], FIRST_AGENTS)}${detailOf(WORKS[0], FIRST_AGENTS)}`);
    const rows = lab.locator("noscript tbody tr");
    await expect(rows).toHaveCount(BRIEF_COUNTS.length);
    for (const [i, n] of BRIEF_COUNTS.entries()) {
      await expect(rows.nth(i)).toBeVisible();
      await expect(rows.nth(i)).toHaveText(`${n}개${WORKS.map((work) => { const { minutes, tokenText } = split(work, n); return `${minutes}분${tokenText}`; }).join("")}`);
    }
    await lab.locator("summary").click();
    await expect(lab.locator("details tbody tr")).toHaveCount(MAX_AGENTS);
    await expect(lab.locator("details tbody tr").last()).toBeVisible();
  });
});

test("RSS 에는 모형이라는 말과 함께 표로 실린다", async ({ request }) => {
  const xml = await (await request.get("/rss.xml")).text();
  expect(xml).toContain(MODEL_NOTICE.strong);
  for (const work of WORKS) for (const n of BRIEF_COUNTS) {
    const { minutes, tokenText } = split(work, n);
    expect(xml).toContain(`<td>${minutes}분, 토큰 ${tokenText}</td>`);
  }
});

test("도판 코드는 이 글에서만 내려받는다", async ({ page }) => {
  const scriptsOf = async (url: string) => {
    const urls = new Set<string>();
    page.on("response", (res) => { if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) urls.add(res.url()); });
    await page.goto(url);
    await waitForHydration(page);
    await page.waitForLoadState("networkidle");
    const bodies = await Promise.all([...urls].map((src) => page.request.get(src).then((res) => res.text())));
    page.removeAllListeners("response");
    return bodies.join("\n");
  };
  expect(await scriptsOf("/blog/hello-world")).not.toContain("일의 종류 고르기");
  expect(await scriptsOf(POST)).toContain("일의 종류 고르기");
});
