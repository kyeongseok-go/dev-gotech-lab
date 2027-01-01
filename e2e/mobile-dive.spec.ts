/** 휴대폰용 Skydive 계열 앱 글: 앱과 AI에 따라 화면이 가는 곳, 깔기 전 확인표 */
import { CHECKS, explainRoute, PHONE_APPS, preflight, REACH_NAMES, ROUTE_COLUMNS, ROUTE_NOTE, routeRows } from "../src/lib/phone-dive";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "mobile-skydive-iphone-galaxy-apps-explained";
const POST = `/blog/${SLUG}`;
const PREVIOUS = "skydive-computer-use-explained";
const ROUTES = "앱과 AI에 따라 내 화면이 가는 곳";
const PREFLIGHT = "깔기 전 확인표";
/** 직접 쓴 글처럼 읽혀야 한다. 깔아 보지 않았으므로 써 본 것처럼 읽히는 말도 없어야 한다 */
const BANNED = ["결론부터", "한 줄 요약", "—", "깔아 봤", "써 봤", "써 보니", "돌려 봤", "영상에서"];

test.describe("자료의 계산", () => {
  test("앱은 셋이고, 앱마다 ChatGPT를 연결하는 길이 맨 앞에 있다", () => {
    expect(PHONE_APPS.map(({ name }) => name)).toEqual(["모바일 다이브", "스카이폰", "프리다이브"]);
    for (const { name, brains } of PHONE_APPS) {
      expect(brains[0].name, name).toBe("ChatGPT");
      expect(brains[0].reach, name).toBe("outside");
    }
  });

  test("스카이폰에는 화면을 밖으로 보내지 않는 길이 없고, 나머지 둘에는 있다", () => {
    const keepsInside = (name: string) => PHONE_APPS.find((app) => app.name === name)!.brains.some(({ reach }) => reach !== "outside");
    expect(keepsInside("스카이폰")).toBe(false);
    expect(keepsInside("모바일 다이브")).toBe(true);
    expect(keepsInside("프리다이브")).toBe(true);
  });

  test("표는 AI 하나에 한 줄이고 칸 수가 머리와 같다", () => {
    const rows = routeRows();
    expect(rows).toHaveLength(PHONE_APPS.reduce((sum, { brains }) => sum + brains.length, 0));
    expect(rows.every((row) => row.length === ROUTE_COLUMNS.length)).toBe(true);
    expect(rows[0][2]).toContain(REACH_NAMES.outside);
  });

  test("고른 길을 한 문장으로 말한다", () => {
    const [mobileDive] = PHONE_APPS;
    expect(explainRoute(mobileDive, mobileDive.brains[2])).toContain("모바일 다이브에서 아이폰 안의 모델 쪽을 고르면 내 화면은 폰 안까지 가요.");
  });

  test("확인표는 남은 수와 먼저 볼 것을 알려 주고, 원본 목록을 바꾸지 않는다", () => {
    const before = JSON.stringify(CHECKS);
    expect(preflight([])).toEqual({ left: 5, isReady: false, text: `5가지가 남았어요. 먼저 볼 것: ${CHECKS[0].ask}` });
    expect(preflight(["spare", "route"]).text).toBe(`3가지가 남았어요. 먼저 볼 것: ${CHECKS[1].ask}`);
    expect(preflight(CHECKS.map(({ id }) => id))).toMatchObject({ left: 0, isReady: true });
    expect(preflight(["없는 항목"]).left).toBe(5);
    expect(JSON.stringify(CHECKS)).toBe(before);
  });
});

test.describe("글", () => {
  const post = blogs.find(({ slug }) => slug === SLUG)!;

  test("제목과 설명에 찾는 말이 있고, 금지한 표현이 없다", () => {
    expect(post.draft).toBe(false);
    for (const word of ["스카이다이브", "아이폰", "갤럭시", "모바일"]) expect(`${post.title} ${post.description}`, word).toContain(word);
    // 한글 이름으로 찾는 사람이 많다. 제목과 설명, 첫 문단에 모두 있어야 한다
    const opening = post.body.split("\n\n")[0];
    for (const place of [post.title, post.description, opening]) expect(place).toContain("모바일 다이브");
    expect(opening).toContain("공식 앱은 아니에요");
    for (const name of ["스카이폰(Skyphone)", "프리다이브(Freedive)"]) expect(post.body.replaceAll("**", ""), name).toContain(name);
    expect(post.tldr).toHaveLength(3);
    const text = [post.title, post.description, ...(post.tldr ?? []), post.body].join("\n");
    for (const phrase of BANNED) expect(text, phrase).not.toContain(phrase);
    expect(text).toContain("깔거나 돌려 보지는 않았어요");
  });

  test("앞 글과 서로 이어진다", async ({ page }) => {
    expect(post.links).toContain(PREVIOUS);
    expect(blogs.find(({ slug }) => slug === PREVIOUS)!.links).toContain(SLUG);
    await page.goto(`/blog/${PREVIOUS}`);
    await expect(page.locator(`.lab-prose a[href="${POST}"]`)).toHaveCount(1);
    await page.goto(POST);
    await expect(page.locator(`.lab-prose a[href="/blog/${PREVIOUS}"]`)).toHaveCount(2);
  });

  test("굵은 글씨 표시가 글자 그대로 새어 나오지 않는다", async ({ page }) => {
    await page.goto(POST);
    await expect(page.locator(".lab-prose")).not.toContainText("**");
    await expect(page.locator(".lab-prose strong").first()).toHaveText("모바일 다이브");
  });

  test("세 저장소를 주인 이름까지 적어 연결한다", async ({ page }) => {
    await page.goto(POST);
    for (const { repo } of PHONE_APPS) await expect(page.locator(`.lab-prose a[href="https://github.com/${repo}"]`), repo).toHaveCount(1);
  });

  test("사이트맵과 RSS에 나오고, 리더에는 도판 대신 표와 목록을 준다", async ({ request }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [ROUTE_NOTE, ...PHONE_APPS.map(({ name }) => name), ...CHECKS.map(({ ask }) => ask)]) expect(item, text).toContain(text);
  });
});

test.describe("도판", () => {
  test("앱과 AI를 고르면 화면이 가는 곳과 조건이 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: ROUTES });
    await expect(lab).toContainText("OpenAI가 화면 전체와 목소리를 받아요");
    await expect(lab).toContainText("iOS 27 이상");
    await lab.getByText("아이폰 안의 모델").click();
    await expect(lab).toContainText("내 화면은 폰 안까지 가요");
    await expect(lab).toContainText("메모리 8GB 아이폰");
    await lab.getByText("스카이폰", { exact: true }).click();
    await expect(lab.getByRole("radio")).toHaveCount(PHONE_APPS.length + 1);
    await expect(lab).toContainText("확인 창이 없다고 적혀 있어요");
    await lab.getByText("프리다이브", { exact: true }).click();
    await lab.getByText("내 컴퓨터의 모델").click();
    await expect(lab).toContainText("내 화면은 내 컴퓨터까지 가요");
    await expect(lab).toContainText("건당 요금이 없어요");
    // 앱을 오가도 고른 AI를 기억한다
    await lab.getByText("모바일 다이브", { exact: true }).click();
    await expect(lab.getByRole("radio", { name: "아이폰 안의 모델" })).toBeChecked();
    diag.assertClean("화면이 가는 곳");
  });

  test("키보드로 앱과 AI를 바꿀 수 있다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: ROUTES });
    await lab.getByRole("radio", { name: /모바일 다이브/ }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: /스카이폰/ })).toBeChecked();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: /프리다이브/ })).toBeChecked();
    await lab.getByRole("radio", { name: "ChatGPT" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(lab.getByRole("radio", { name: "API 키" })).toBeChecked();
  });

  test("확인표는 표시한 만큼 세고, 다 챙기면 문장이 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: PREFLIGHT });
    const boxes = lab.getByRole("checkbox");
    await expect(boxes).toHaveCount(CHECKS.length);
    await expect(lab).toContainText(`0/5 ${preflight([]).text}`);
    await boxes.nth(0).check();
    await expect(lab).toContainText(`1/5 ${preflight(["spare"]).text}`);
    await boxes.nth(1).focus();
    await page.keyboard.press("Space");
    await expect(lab).toContainText("2/5");
    for (const i of [2, 3, 4]) await boxes.nth(i).check();
    await expect(lab).toContainText(`5/5 ${preflight(CHECKS.map(({ id }) => id)).text}`);
    await boxes.nth(4).uncheck();
    await expect(lab).toContainText(`4/5 1가지가 남았어요`);
    diag.assertClean("확인표");
  });
});

test.describe("화면", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 옆으로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
        // 가장 긴 선택지를 골라도 넘치지 않는다
        const lab = page.getByRole("figure", { name: ROUTES });
        await lab.getByText("프리다이브", { exact: true }).click();
        await lab.getByText("내 컴퓨터의 모델").click();
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        const box = (await lab.boundingBox())!;
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("처음 고른 값과 확인표의 글이 그대로 읽힌다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: ROUTES });
    await expect(lab).toContainText(explainRoute(PHONE_APPS[0], PHONE_APPS[0].brains[0]));
    await expect(lab).toContainText(ROUTE_NOTE);
    const check = page.getByRole("figure", { name: PREFLIGHT });
    for (const { ask, why } of CHECKS) await expect(check).toContainText(`${ask}${why}`);
  });
});
