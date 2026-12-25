/** 애플 인증서 해설 글: 첫 카드를 못 읽게 만들면 열쇠와 이름의 주인이 갈리는 도판 */
import { gzipSync } from "node:zlib";
import { buildGraph, topicsFor } from "../src/lib/graph/build-graph";
import { CARDS, connect, explain, FIRST_CARD_ALT, keptCards, STATES } from "../src/lib/first-card";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "apple-first-certificate-explained";
const POST = `/blog/${SLUG}`;
const FIGURE = "못 읽는 카드를 고르면 열쇠와 이름의 주인이 어떻게 되는지 보기";

/** 원고와 함께 만든 파이썬 모형(first_card.py)의 출력. 도판에는 앞의 두 방식만 나온다 */
const MODEL_OUTPUT = `
[모두 멀쩡함]
  버리고 계속: 열쇠=모르는 사람, 이름=모르는 사람
  0번이면 멈춤: 열쇠=모르는 사람, 이름=모르는 사람
[0번 카드를 못 읽음]
  버리고 계속: 열쇠=모르는 사람, 이름=전화 주인  ← 주인이 달라요
  0번이면 멈춤: 연결 거절
[1번 카드를 못 읽음]
  버리고 계속: 열쇠=모르는 사람, 이름=모르는 사람
  0번이면 멈춤: 열쇠=모르는 사람, 이름=모르는 사람
[2번 카드를 못 읽음]
  버리고 계속: 열쇠=모르는 사람, 이름=모르는 사람
  0번이면 멈춤: 열쇠=모르는 사람, 이름=모르는 사람
`;

const brokenLabel = (broken: number | null) => (broken === null ? "없음" : `${broken}번`);
const modeLabel = (mode: string) => (mode === "before" ? "고치기 전" : "고친 뒤");

test.describe("첫 카드 도판의 계산", () => {
  test("여덟 상태의 열쇠와 이름이 파이썬 모형의 출력과 같다", () => {
    const lines = [null, 0, 1, 2].flatMap((broken) => [
      broken === null ? "[모두 멀쩡함]" : `[${broken}번 카드를 못 읽음]`,
      ...(["before", "after"] as const).map((mode) => {
        const result = connect(mode, broken);
        const text = result ? `열쇠=${result.key}, 이름=${result.name}${result.isMixedUp ? "  ← 주인이 달라요" : ""}` : "연결 거절";
        return `  ${mode === "before" ? "버리고 계속" : "0번이면 멈춤"}: ${text}`;
      }),
    ]);
    expect(lines.join("\n")).toBe(MODEL_OUTPUT.trim());
    expect(STATES).toHaveLength(8);
  });

  test("고치기 전에는 뒤쪽 장이 앞으로 오고, 고친 뒤에는 0번에서 멈춘다", () => {
    expect(keptCards("before", null)).toEqual([0, 1, 2]);
    expect(keptCards("before", 0)).toEqual([1, 2]);
    expect(keptCards("before", 1)).toEqual([0, 2]);
    expect(keptCards("after", 0)).toBeNull();
    expect(keptCards("after", 2)).toEqual([0, 1]);
  });

  test("없는 번호를 망가뜨리라고 하면 알린다", () => {
    expect(() => connect("before", 3)).toThrow(/3/);
  });

  test("주인이 갈리는 상태는 하나뿐이고, 설명도 그 상태에서만 다르다고 말한다", () => {
    const mixed = STATES.filter(({ mode, broken }) => connect(mode, broken)?.isMixedUp);
    expect(mixed).toEqual([{ mode: "before", broken: 0 }]);
    expect(explain("before", 0)).toContain("열쇠는 모르는 사람 것인데 이름은 전화 주인");
    expect(explain("after", 0)).toContain("연결을 끊었어요");
  });
});

test.describe("첫 카드 도판", () => {
  test("키보드만으로 여덟 상태에 모두 가고, 글자가 계산과 같다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: FIGURE });
    const card = lab.getByRole("group", { name: "못 읽을 카드" });
    const code = lab.getByRole("group", { name: "코드" });
    await expect(lab.getByRole("status")).toHaveText(explain("before", null));
    for (const mode of ["before", "after"] as const) {
      await card.getByRole("radio", { name: "없음" }).focus();
      await page.keyboard.press("Space");
      await code.getByRole("radio", { name: "고치기 전" }).focus();
      await page.keyboard.press("Space");
      if (mode === "after") await page.keyboard.press("ArrowRight");
      await expect(code.getByRole("radio", { name: modeLabel(mode) })).toBeChecked();
      await card.getByRole("radio", { name: "없음" }).focus();
      for (const broken of [null, 0, 1, 2]) {
        if (broken !== null) await page.keyboard.press("ArrowRight");
        await expect(card.getByRole("radio", { name: brokenLabel(broken) })).toBeChecked();
        await expect(lab.getByRole("status")).toHaveText(explain(mode, broken));
        const result = connect(mode, broken);
        const verdict = lab.getByTestId("first-card-result");
        if (!result) await expect(verdict).toHaveText("연결을 끊었어요");
        else {
          await expect(verdict).toContainText(result.key);
          await expect(verdict).toContainText(result.name);
          await expect(verdict).toContainText(result.isMixedUp ? "주인이 달라요" : "주인이 같아요");
        }
        await expect(lab.getByText("못 읽음", { exact: true })).toHaveCount(broken === null ? 0 : 1);
        await expect(lab.getByText("여기서 멈췄어요")).toHaveCount(result ? 0 : 1);
      }
    }
    diag.assertClean("첫 카드 도판");
  });

  test("0번을 버리면 1번이 첫 자리로 옮겨 오고, 움직임을 줄이면 바로 끝난 상태가 된다", async ({ page }) => {
    const slide = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const lab = page.getByRole("figure", { name: FIGURE });
      await lab.scrollIntoViewIfNeeded();
      const running = await lab.evaluate(async (el) => {
        el.querySelector<HTMLInputElement>('input[value="0"]')?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length;
      });
      // 다 옮겨 온 뒤에는 1번 카드가 첫 자리와 겹친다
      await expect.poll(() => lab.evaluate((el) => {
        const [slot, moved] = [el.querySelector("[data-slot='0']")!, el.querySelector("[data-sorted='1']")!].map((node) => node.getBoundingClientRect().left);
        return Math.abs(slot - moved);
      })).toBeLessThan(1.5);
      await expect(lab.locator("[data-sorted='1']")).toContainText("원래 1번");
      await expect(lab.locator("[data-sorted='1']")).toContainText("지금 0번");
      return running;
    };
    expect(await slide("no-preference")).toBeGreaterThan(0);
    expect(await slide("reduce")).toBe(0);
  });

  test("모형이라는 말과 이 그림이 보여 주지 않는 것이 늘 보인다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: FIGURE });
    await expect(lab.getByText("실제 인증서나 에어드롭을 다루지 않아요")).toBeVisible();
    await expect(lab.getByText("같은 주인인지까지만 보여 줘요")).toBeVisible();
    await lab.getByText("모든 상태를 표로 보기").click();
    await expect(lab.locator("details tbody tr")).toHaveCount(STATES.length);
  });

  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        const lab = page.getByRole("figure", { name: FIGURE });
        await lab.getByText("모든 상태를 표로 보기").click();
        const top = () => lab.locator("details").evaluate((el) => el.getBoundingClientRect().top - el.closest("figure")!.getBoundingClientRect().top);
        const tops = new Set<number>();
        for (const { mode, broken } of STATES) {
          await lab.getByRole("radio", { name: modeLabel(mode) }).check({ force: true });
          await lab.getByRole("radio", { name: brokenLabel(broken), exact: true }).check({ force: true });
          expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
          // 상태를 바꿔도 아래 글이 밀리지 않는다
          tops.add(Math.round(await top()));
          if (broken === 0) expect(await seriousA11yViolations(page)).toEqual([]);
        }
        expect([...tops]).toHaveLength(1);
      });
    }
  }
});

test.describe("글", () => {
  test("공지와 원문, 버전이 있고 초안의 흔적은 없다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const text of ["CVE-2026-114015", "27.3.1", "26.7.5", "수신 끔", "직접 재현해 보지는 않았어요", "직접 해 보지 않은 것"]) await expect(prose).toContainText(text);
    for (const href of ["https://support.apple.com/en-us/100100", "https://calif.io/research/airdrop"]) await expect(prose.locator(`a[href="${href}"]`).first()).toBeVisible();
    expect(await page.content()).not.toMatch(/글쓴이 확인 필요|도판 자리/);
    await expect(prose).not.toContainText("**");
  });

  test("앞선 글과 서로 잇고, 관련 글과 지식 그래프, 사이트맵, RSS에 나온다", async ({ page, request }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.links).toContain("agent-skill-safety-checklist");
    expect(blogs.find(({ slug }) => slug === "agent-skill-safety-checklist")?.links).toContain(SLUG);
    const doc = { kind: "post" as const, slug: SLUG, title: post.title, summary: "", href: POST, terms: post.tags };
    expect(topicsFor(doc).map(({ id }) => id)).toContain("security");
    expect(buildGraph([doc]).nodes.map(({ id }) => id)).toContain(`post:${SLUG}`);
    await page.goto(POST);
    await expect(page.getByRole("region", { name: "이 글을 언급한 글" }).locator('a[href="/blog/agent-skill-safety-checklist"]')).toHaveCount(1);
    expect(await page.locator('section[aria-labelledby="related-title"] a').count()).toBeGreaterThan(0);
    await page.goto("/graph");
    await expect(page.locator(`section[aria-labelledby=graph-index] a[href="${POST}"]`)).toHaveCount(1);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    // 리더에서는 도판 대신 같은 뜻의 글과 여덟 줄 표를 준다
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    expect(item).toContain(FIRST_CARD_ALT);
    for (const { mode, broken } of STATES) expect(item).toContain(explain(mode, broken));
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림과 표만으로 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: FIGURE });
    await expect(lab.getByText(CARDS[1].owner).first()).toBeVisible();
    await expect(lab.getByRole("status")).toHaveText(explain("before", null));
    await expect(lab.getByRole("radio")).toHaveCount(0);
    const rows = lab.locator("noscript tbody tr");
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toBeVisible();
    await expect(rows.first()).toContainText(explain("before", 0));
    await expect(rows.last()).toContainText(explain("after", 0));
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
  const marker = "한 장을 못 읽게 만들어 보세요";
  expect((await scriptsOf("/blog/hello-world")).join("\n")).not.toContain(marker);
  const holders = (await scriptsOf(POST)).filter((body) => body.includes(marker));
  expect(holders.length).toBeGreaterThan(0);
  for (const body of holders) expect(gzipSync(body).length).toBeLessThanOrEqual(10 * 1024);
});
