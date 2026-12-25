/** NoModem 해설 글: 전파를 숫자로, 4ms 시간표, 접속 여덟 단계 */
import { bitsOf, driftDegrees, FIRST_TRANSMIT, heldAt, iqAt, MANY_JOBS, readingMs, readingOf, schedule, SIGN_IN, SPAN, STEPS } from "../src/lib/nomodem";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";

const POST = "/blog/nomodem-esp32-lte-explained";
const IQ = "전파를 숫자로 읽을 때 점이 도는 모습";
const DEADLINE = "부탁을 받고 4ms 뒤에 답하는 시간표";
const SIGN_IN_STAGE = "4G에 접속하는 여덟 단계";

test.describe("NoModem 도판의 계산", () => {
  test("시계가 맞으면 점이 멈추고, 어긋난 만큼 돈다", () => {
    expect(driftDegrees(0)).toBe(0);
    // 2,140MHz 의 1ppm 은 2,140Hz, 기호 하나(1/15,000초) 동안 0.1427바퀴
    expect(driftDegrees(1)).toBeCloseTo((2140 / 15000) * 360, 6);
    expect(driftDegrees(3)).toBeCloseTo(154.08, 6);
    for (let step = 0; step <= STEPS; step++) expect(iqAt(0, step)).toEqual(iqAt(0, 0));
  });

  test("시계가 빠르면 점은 시계 방향으로 돌고 크기는 그대로다", () => {
    expect(iqAt(1, STEPS).q).toBeLessThan(iqAt(1, 0).q);
    for (let step = 0; step <= STEPS; step++) {
      const { i, q } = iqAt(7.3, step);
      expect(Math.hypot(i, q)).toBeCloseTo(1, 9);
    }
  });

  test("네 자리는 규격의 QPSK 표와 같고, 많이 돌면 다른 값으로 읽힌다", () => {
    expect([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, q]) => bitsOf({ i, q }))).toEqual(["00", "01", "10", "11"]);
    expect(bitsOf(iqAt(0, STEPS))).toBe("00");
    expect(bitsOf(iqAt(0.1, STEPS))).toBe("00");
    expect(bitsOf(iqAt(3, STEPS))).toBe("11");
  });

  test("한 바퀴쯤 돌아 00 자리에 돌아온 것은 맞게 읽은 것과 구별한다", () => {
    expect([0, 0.1, 3, 6, 6.2, 7, 7.8, 8].map(readingOf)).toEqual(["still", "kept", "wrong", "wrong", "lucky", "lucky", "lucky", "wrong"]);
  });

  test("자동 넘김은 글이 길수록 오래 기다리고 적어도 6초는 준다", () => {
    const waits = SIGN_IN.map(readingMs);
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(6000);
    expect(readingMs({ title: "가", body: "가".repeat(80) })).toBeGreaterThan(readingMs({ title: "가", body: "가".repeat(40) }));
  });

  test("부탁 하나는 4ms 까지 제때, 넘으면 늦는다", () => {
    expect(schedule(4, 1)[0]).toEqual({ askedAt: 0, startsAt: 0, endsAt: 4, replyAt: 4, isOnTime: true });
    expect(schedule(4.5, 1)[0].isOnTime).toBe(false);
  });

  test("1ms마다 오면 1ms 를 넘는 일은 밀려서 뒤쪽부터 늦는다", () => {
    const onTime = (work: number) => schedule(work, MANY_JOBS).map(({ isOnTime }) => isOnTime);
    expect(onTime(1).every(Boolean)).toBe(true);
    expect(onTime(2)).toEqual([true, true, true, false, false, false]);
    expect(schedule(1, MANY_JOBS).at(-1)?.replyAt).toBeLessThan(SPAN);
  });

  test("접속은 여덟 단계이고 셋째 단계부터 전파를 내보낸다", () => {
    expect(SIGN_IN).toHaveLength(8);
    expect(FIRST_TRANSMIT).toBe(2);
    expect(heldAt(1)).toEqual(["시각", "기지국 설정"]);
    expect(heldAt(2)).toEqual(heldAt(1));
    expect(heldAt(6)).toContain("데이터");
    expect(heldAt(7)).toEqual([]);
  });
});

test.describe("NoModem 도판", () => {
  test("시계 오차를 바꾸면 읽은 값이 달라지고, 보정하면 되돌아온다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: IQ });
    const status = lab.getByRole("status");
    await expect(status).toContainText("11로 읽혀요");
    await lab.getByRole("slider", { name: "시계 오차" }).focus();
    await page.keyboard.press("Home");
    await expect(status).toContainText("점이 멈췄어요");
    await page.keyboard.press("ArrowRight");
    await expect(status).toContainText("0.1ppm");
    await expect(status).toContainText("그대로 00");
    await lab.getByRole("slider", { name: "시계 오차" }).fill("7");
    await expect(status).toContainText("한 바퀴쯤 돌아서 우연히 00으로 읽혀요");
    await expect(status).not.toContainText("그대로 00");
    await lab.getByRole("slider", { name: "시계 오차" }).focus();
    await page.keyboard.press("End");
    await expect(status).toContainText("514도");
    await lab.getByRole("button", { name: "기지국에 맞추기" }).press("Enter");
    await expect(status).toContainText("점이 멈췄어요");
    diag.assertClean("I/Q 도판");
  });

  test("읽는 순서를 옮기면 I와 Q 숫자가 바뀌고, 재생은 끝에서 멈춘다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: IQ });
    const order = lab.getByRole("slider", { name: "읽는 순서" });
    await order.fill("0");
    await expect(lab.getByTestId("iq-now")).toContainText("+0.71");
    await expect(lab.getByTestId("iq-now")).not.toContainText("-");
    // 판정은 읽는 순서와 상관없이 기호가 끝날 때를 말한다
    await expect(lab.getByRole("status")).toContainText("기호가 끝날 때는 11로 읽혀요");
    await lab.getByRole("button", { name: "재생" }).click();
    await expect(order).toHaveValue(String(STEPS));
    await expect(lab.getByRole("button", { name: "재생" })).toBeVisible();
    await expect(lab.getByTestId("iq-now")).toContainText("-");
  });

  test("계산이 4ms 를 넘으면 답할 칸을 놓친다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: DEADLINE });
    const status = lab.getByRole("status");
    const work = lab.getByRole("slider", { name: "계산에 걸리는 시간" });
    await expect(status).toContainText("1.5ms 기다렸다가");
    await work.fill("4");
    await expect(status).toContainText("딱 맞춰");
    await work.press("ArrowRight");
    await expect(status).toContainText("칸을 놓쳤어요");
    await lab.getByRole("radio", { name: "1ms마다 하나씩" }).focus();
    await page.keyboard.press("Space");
    await work.fill("2");
    await expect(status).toContainText("6개 가운데 3개");
    await work.fill("1");
    await expect(status).toContainText("6개 모두");
  });

  test("여덟 단계를 끝까지 넘기고, 셋째 단계부터 송신이라고 알린다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: SIGN_IN_STAGE });
    const next = lab.getByRole("button", { name: "다음 단계" });
    for (const [i, { title }] of SIGN_IN.entries()) {
      await expect(lab.getByTestId("sign-in-now")).toContainText(title);
      await expect(lab.getByTestId("sign-in-now")).toContainText(i < FIRST_TRANSMIT ? "듣기만 해요" : "송신이 필요한 구간, 허가가 있어야 해요");
      await expect(lab.getByTestId("sign-in-now")).toContainText("손에 쥔 것");
      if (i < SIGN_IN.length - 1) await next.press("Enter");
    }
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await next.press("Enter");
    await expect(lab.getByTestId("sign-in-now")).toContainText("끊기고 다시 붙기");
    await lab.getByRole("button", { name: "이전 단계" }).press("Enter");
    await expect(lab.getByTestId("sign-in-now")).toContainText("주고받기");
  });

  test("움직임을 줄이면 끝난 상태로 멈춰 있고 재생 버튼이 없다", async ({ page }) => {
    const moving = async (reducedMotion: "reduce" | "no-preference") => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(POST);
      await waitForHydration(page);
      const names = [IQ, DEADLINE, SIGN_IN_STAGE];
      for (const name of names) {
        const play = page.getByRole("figure", { name }).getByRole("button", { name: "재생" });
        if (reducedMotion === "reduce") await expect(play).toHaveCount(0);
        else await expect(play).toBeVisible();
      }
      return page.getByRole("figure", { name: SIGN_IN_STAGE }).evaluate(async (el) => {
        el.querySelector<HTMLButtonElement>('button[aria-label="다음 단계"]')?.click();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a instanceof CSSAnimation).length;
      });
    };
    expect(await moving("no-preference")).toBeGreaterThan(0);
    expect(await moving("reduce")).toBe(0);
  });

  test("재생 버튼 셋은 이름이 서로 다르다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const names = await page.locator(".lab-prose .motion-only").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label") ?? ""));
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
    for (const name of names) expect(name).toContain("재생");
  });

  test("송신 경고와 해 보지 않았다는 말이 첫 도판보다 앞에 있고, 설정값은 없다", async ({ page }) => {
    await page.goto(POST);
    const text = await page.locator(".lab-prose").innerText();
    const before = text.slice(0, text.indexOf("시계 오차"));
    for (const phrase of ["불법", "실험실", "케이블", "허가", "만든 사람이 공개한 결과", "직접 해 보지 않았어요"]) expect(before).toContain(phrase);
    expect(text).not.toMatch(/CONFIG_|idf\.py|export |LTE_SOCKETS_LAB|sdkconfig/);
    expect(text).not.toContain("**");
  });

  for (const theme of ["light", "dark"] as const) {
    for (const width of [320, 390, 768, 1440]) {
      test(`${width}px ${theme} 에서 가로로 넘치지 않고 접근성 위반이 없다`, async ({ page }) => {
        await presetTheme(page, theme);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 844 });
        await page.goto(POST);
        await waitForHydration(page);
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
        await page.getByRole("figure", { name: DEADLINE }).getByRole("radio", { name: "1ms마다 하나씩" }).check({ force: true });
        const next = page.getByRole("figure", { name: SIGN_IN_STAGE }).getByRole("button", { name: "다음 단계" });
        for (let i = 0; i < 6; i++) await next.click();
        expect(await horizontalOverflow(page)).toEqual({ overflow: 0, culprits: [] });
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림과 글만으로 세 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const iq = page.getByRole("figure", { name: IQ });
    await expect(iq.locator("svg").first()).toBeVisible();
    await expect(iq.getByRole("status")).toContainText("11로 읽혀요");
    await expect(iq.getByRole("slider")).toHaveCount(0);
    const deadline = page.getByRole("figure", { name: DEADLINE });
    await expect(deadline.getByRole("status")).toContainText("1.5ms 기다렸다가");
    await expect(deadline.locator("noscript p")).toContainText("4ms를 넘기면");
    const steps = page.getByRole("figure", { name: SIGN_IN_STAGE }).locator("noscript li");
    await expect(steps).toHaveCount(SIGN_IN.length);
    await expect(steps.last()).toBeVisible();
    await expect(steps.last()).toContainText(SIGN_IN[7].body);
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
  const { gzipSync } = await import("node:zlib");
  const other = (await scriptsOf("/blog/hello-world")).join("\n");
  const own = await scriptsOf(POST);
  for (const marker of ["기지국에 맞추기", "1ms마다 하나씩", "듣기만 해요"]) {
    expect(other).not.toContain(marker);
    const holders = own.filter((body) => body.includes(marker));
    expect(holders.length, marker).toBeGreaterThan(0);
    for (const body of holders) expect(gzipSync(body).length, marker).toBeLessThanOrEqual(10 * 1024);
  }
});
