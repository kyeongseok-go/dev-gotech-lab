/** AI가 쓴 코드 검토 해설 글: 변경을 고르면 사람 자리가 바뀌는 검토 화면 */
import { CHANGES, DEPTH_WORDS, FIRST_CHANGE, SEAT_NAMES, SEAT_WORDS } from "../src/lib/review-gates";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/how-much-ai-code-to-review";
const GATES = "변경에 따라 달라지는 검토 화면";
const pickOf = (pick: string) => {
  const found = CHANGES.find((change) => change.pick === pick);
  if (!found) throw new Error(`${pick} 이 없습니다`);
  return found;
};

test.describe("원문 값", () => {
  test("사람 수와 자리가 공식 글의 등급과 같다", () => {
    expect(CHANGES.map(({ pick, risk, count, seats }) => [pick, risk, count, ...seats])).toEqual([
      ["문구 수정", "위험 낮음", "0명", "optional", "optional"],
      ["캐시 변경", "위험 보통", "1명", "needed", "optional"],
      ["CI 설정", "늘 사람이 보는 곳", "1명 이상", "needed", "unknown"],
      ["결제 코드", "위험 높음", "2명", "needed", "needed"],
    ]);
  });

  test("원문에 없는 결제 코드의 2명만 예시로 표시한다", () => {
    expect(CHANGES.filter(({ isExample }) => isExample).map(({ pick }) => pick)).toEqual(["결제 코드"]);
    expect(pickOf("결제 코드").summary).toContain("예시");
  });
});

test.describe("검토 화면 도판", () => {
  test("변경을 고르면 코드, 깊이, 사람 자리, 설명이 함께 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: GATES });
    await expect(lab.getByRole("radio", { name: CHANGES[FIRST_CHANGE].pick })).toBeChecked();
    for (const change of CHANGES) {
      await lab.getByRole("radio", { name: change.pick }).check({ force: true });
      await expect(lab.getByRole("status")).toHaveText(`${change.title}${change.body}`);
      await expect(lab.locator(".review-diff")).toContainText(change.file);
      await expect(lab.locator('[data-kind="added"] code')).toHaveText(change.added);
      await expect(lab.locator(".review-count")).toContainText(`사람 ${change.count}`);
      await expect(lab.locator(".review-checks > li")).toHaveCount(3);
      await expect(lab.locator(".review-checks")).toContainText(`깊이: ${DEPTH_WORDS[change.depth]}`);
      const seats = lab.locator(".review-seat");
      await expect(seats).toHaveCount(SEAT_NAMES.length);
      for (const [i, state] of change.seats.entries()) await expect(seats.nth(i)).toHaveText(`?${SEAT_NAMES[i]}${SEAT_WORDS[state]}`);
      // 예시 꼬리표: 코드 조각과 깊이에는 늘, 등급과 사람 수에는 결제 코드에서만
      await expect(lab.locator(".review-example")).toHaveCount(change.isExample ? 4 : 2);
    }
    diag.assertClean("검토 화면");
  });

  test("사람 자리는 채움, 빈 점선, 물음표로 갈린다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: GATES });
    const opacityOf = (seat: number, part: string) => lab.locator(".review-seat").nth(seat).locator(part).evaluate((el) => getComputedStyle(el).opacity);
    await lab.getByRole("radio", { name: "CI 설정" }).check({ force: true });
    expect([await opacityOf(0, ".review-body"), await opacityOf(0, ".review-unknown")]).toEqual(["1", "0"]);
    expect([await opacityOf(1, ".review-body"), await opacityOf(1, ".review-unknown")]).toEqual(["0", "1"]);
    await lab.getByRole("radio", { name: "문구 수정" }).check({ force: true });
    for (const seat of [0, 1]) expect([await opacityOf(seat, ".review-body"), await opacityOf(seat, ".review-unknown")]).toEqual(["0", "0"]);
  });

  test("방향키로 고르고 초점 테두리가 보인다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: GATES });
    await lab.getByRole("radio", { name: "캐시 변경" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: "CI 설정" })).toBeChecked();
    await expect(lab.getByRole("status")).toContainText(pickOf("CI 설정").title);
    const outline = await lab.locator(".pick-chip", { hasText: "CI 설정" }).evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe("solid");
  });

  test("움직임을 줄이면 사람이 바로 앉는다", async ({ page }) => {
    const running = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      return page.getByRole("figure", { name: GATES }).evaluate(async (el) => {
        [...el.querySelectorAll<HTMLInputElement>("input[type=radio]")].at(-1)?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return [...el.querySelectorAll(".review-seat")].flatMap((seat) => seat.getAnimations({ subtree: true })).length;
      });
    };
    expect(await running("no-preference")).toBeGreaterThan(0);
    expect(await running("reduce")).toBe(0);
  });

  test("변경을 바꿔도 아래 글이 밀리지 않는다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of [320, 360, 390, 600, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: GATES });
      const heights: number[] = [];
      for (const { pick } of CHANGES) {
        await lab.getByRole("radio", { name: pick }).check({ force: true });
        heights.push(await lab.evaluate((el) => Math.round(el.getBoundingClientRect().height)));
      }
      expect(new Set(heights).size, `${width}px 도판 높이 ${heights.join(", ")}`).toBe(1);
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
        const lab = page.getByRole("figure", { name: GATES });
        for (const { pick } of CHANGES) {
          await lab.getByRole("radio", { name: pick }).check({ force: true });
          expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
          // 도판 안의 글자가 자기 칸을 넘지 않는다
          expect(await lab.evaluate((el) => [...el.querySelectorAll("*")].filter((n) => n.getBoundingClientRect().right > el.getBoundingClientRect().right + 0.5).length)).toBe(0);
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
  for (const memo of ["글쓴이 확인 필요", "[J1]"]) expect(html).not.toContain(memo);
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("고르는 단추는 사라지고 네 가지가 모두 글로 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: GATES });
    await expect(lab.locator("fieldset")).toBeHidden();
    await expect(lab.getByRole("status")).toContainText(CHANGES[FIRST_CHANGE].title);
    for (const [i, { pick, summary }] of CHANGES.entries()) {
      const line = lab.locator("noscript li").nth(i);
      await expect(line).toBeVisible();
      await expect(line).toHaveText(`${pick}: ${summary}`);
    }
  });
});

test("RSS 에는 네 가지 변경이 글로 실린다", async ({ request }) => {
  const xml = await (await request.get("/rss.xml")).text();
  for (const { pick, summary } of CHANGES) expect(xml).toContain(`<strong>${pick}</strong>: ${summary}`);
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
  expect(await scriptsOf("/blog/hello-world")).not.toContain("바꾼 것 고르기");
  expect(await scriptsOf(POST)).toContain("바꾼 것 고르기");
});
