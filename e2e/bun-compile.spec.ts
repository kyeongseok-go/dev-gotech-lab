/** Bun 1.5 bun compile 해설 글: 켠 뒤 처리한 요청 견주기, 코드마다 세 방식의 결과 */
import { gzipSync } from "node:zlib";
import { explainRace, gaps, laneText, lanesAt, LAST_SECOND, overtakenAt, RACE_NOTE, RACE_SECONDS, SERVERS, VERSUS } from "../src/lib/bun-race";
import { CASES, explainCase, VERDICTS, verdictOf, waysOf, WAYS_NOTE } from "../src/lib/bun-ways";
import { buildGraph, topicsFor } from "../src/lib/graph/build-graph";
import { expect, horizontalOverflow, presetTheme, seriousA11yViolations, test, waitForHydration } from "./support/fixtures";
import { blogs, PRODUCTION_ORIGIN } from "./support/site";

const SLUG = "bun-native-compile-explained";
const POST = `/blog/${SLUG}`;
const RACE = "서버를 켠 뒤 JIT이 언제 따라잡는지 보기";
const WAYS = "코드마다 세 방식의 결과 보기";
const PLAY = "15초까지 돌려 보기";

/** 실험 출력(lab/04_server.out)의 누적 줄 그대로. 도판의 값은 설계표에서 따로 옮겼다 */
const SERVER_OUTPUT = `
express jit 6026, 14596, 25682, 37432, 49719, 61787, 75138, 87478, 100446, 113274, 126039, 139017, 151890, 164629, 177620
express bytecode 6140, 14917, 24966, 36388, 48778, 60738, 73870, 86312, 99068, 111873, 124586, 137426, 150120, 162000, 174877
express aot 11169, 22684, 34447, 45676, 57307, 68544, 80291, 91729, 103551, 116441, 129226, 141628, 153531, 165369, 176780
fastify jit 7946, 18227, 31944, 46100, 61634, 76943, 92523, 109071, 125192, 141542, 158069, 174188, 190401, 206685, 222788
fastify bytecode 8465, 19675, 35451, 51467, 68370, 85284, 102353, 119233, 135928, 153092, 168931, 185469, 201978, 218791, 235503
fastify aot 13248, 26643, 39184, 52689, 65853, 79506, 92795, 106489, 119909, 133715, 147374, 160982, 174638, 187698, 201055
hono jit 13832, 29177, 46086, 62390, 79567, 96483, 113347, 129546, 146454, 163273, 180339, 197344, 214299, 232180, 250784
hono bytecode 13556, 28329, 44067, 59835, 75882, 91659, 107720, 124181, 140264, 156805, 182121, 200519, 217636, 235529, 254297
hono aot 15652, 31629, 49242, 64590, 81385, 98523, 115186, 134769, 154371, 174056, 198391, 218668, 239423, 259917, 279991
`;

/** 도판 설계(figure.md)의 표: 조각 | bun run | JIT 실행 파일 | 기계어 빌드 | 기계어 실행. 05_compat.out 과 견줬다 */
const COMPAT_TABLE = `
type-error | 3000 | 3000 | 멈춤 TS2322 | 없음
wrong-type | 6 21 | 6 21 | 됨 경고 0 | 6 21
patch-always | 1 | 1 | 멈춤 TS100014 | 없음
patch-maybe | 2,4 | 2,4 | 됨 경고 1 | TypeError
late-import | 나중에 놓은 파일 | 나중에 놓은 파일 | 됨 경고 1 | ERR_MODULE_NOT_FOUND
side-file | 안녕 | ENOENT | 됨 경고 1 | ENOENT
dotenv | from-dotenv | from-dotenv | 됨 경고 0 | undefined
macro | 빌드할 때 | 빌드할 때 | 멈춤 TS100053 | 없음
`;

const serverOf = (id: string) => SERVERS.find((one) => one.id === id)!;
const caseOf = (id: string) => CASES.find((one) => one.id === id)!;

test.describe("요청 견주기의 계산", () => {
  test("아홉 줄의 값이 실험 출력과 같다", () => {
    const names = { jit: "jit", bytecode: "bytecode", native: "aot" } as const;
    const lines = ["express", "fastify", "hono"].flatMap((id) => (["jit", "bytecode", "native"] as const).map((mode) => `${id} ${names[mode]} ${serverOf(id).counts[mode].join(", ")}`));
    expect(lines.join("\n")).toBe(SERVER_OUTPUT.trim());
    for (const { counts } of SERVERS) for (const row of Object.values(counts)) expect(row).toHaveLength(LAST_SECOND);
  });

  test("JIT이 앞지르는 때는 Fastify 8초, Express 15초이고 Hono에는 없다", () => {
    expect(["fastify", "express", "hono"].map((id) => overtakenAt(serverOf(id), "jit"))).toEqual([8, 15, null]);
    expect(["fastify", "express", "hono"].map((id) => overtakenAt(serverOf(id), "bytecode"))).toEqual([5, null, null]);
  });

  test("아래 한 줄이 초마다 설계와 같다", () => {
    for (let second = 1; second <= LAST_SECOND; second++) {
      expect(explainRace(serverOf("fastify"), second, false)).toBe(second < 8 ? "기계어가 앞서 있어요." : "JIT이 앞질렀어요. 앞지른 때는 잴 때마다 달랐어요.");
      expect(explainRace(serverOf("express"), second, false)).toBe(second < 15 ? "기계어가 앞서 있어요." : "이제 막 JIT이 앞질렀어요. 다섯 번의 결과가 서로 겹쳐요.");
      expect(explainRace(serverOf("hono"), second, false)).toBe("15초 안에는 따라잡히지 않았어요. 다만 다섯 번의 결과가 서로 겹쳐요.");
    }
  });

  test("--bytecode를 함께 보면 그쪽이 기계어를 앞섰는지도 말한다", () => {
    expect(explainRace(serverOf("fastify"), 4, true)).toContain("--bytecode를 붙인 쪽도 기계어 뒤에 있어요.");
    // 막대에는 bytecode 가 "앞섬"인데 아래 한 줄이 기계어가 앞선다고만 하면 서로 어긋난다
    expect(explainRace(serverOf("fastify"), 5, true)).toBe("옵션을 붙이지 않은 JIT보다는 기계어가 앞서 있어요. --bytecode를 붙인 쪽은 5초부터 기계어를 앞섰어요.");
    expect(explainRace(serverOf("fastify"), 9, true)).toContain("JIT이 앞질렀어요. 앞지른 때는 잴 때마다 달랐어요. --bytecode를 붙인 쪽은 5초부터");
  });

  test("막대는 서버의 15초 최댓값을 100%로 고정하고, 앞선 쪽은 하나다", () => {
    for (const server of SERVERS) for (const withBytecode of [false, true]) for (let second = 1; second <= LAST_SECOND; second++) {
      const top = Math.max(...Object.values(server.counts).map((row) => row[LAST_SECOND - 1]));
      const lanes = lanesAt(server, second, withBytecode);
      expect(lanes.map(({ id }) => id)).toEqual(withBytecode ? ["native", "jit", "bytecode"] : ["native", "jit"]);
      for (const lane of lanes) {
        expect(lane.count).toBe(server.counts[lane.id][second - 1]);
        expect(lane.share).toBeCloseTo((lane.count / top) * 100, 8);
      }
      expect(lanes.filter(({ isAhead }) => isAhead).map(({ count }) => count)).toEqual([Math.max(...lanes.map(({ count }) => count))]);
    }
  });

  test("차이는 같은 초의 두 값을 뺀 것뿐이다", () => {
    expect(gaps(serverOf("fastify")).slice(0, 9)).toEqual([5302, 8416, 7240, 6589, 4219, 2563, 272, -2582, -5283]);
    expect(gaps(serverOf("express")).at(-1)).toBe(-840);
    expect(gaps(serverOf("hono")).every((gap) => gap > 0)).toBe(true);
  });
});

test.describe("세 방식의 결과", () => {
  test("여덟 조각의 결과가 설계표와 같다", () => {
    const lines = CASES.map((one) => {
      const [run, jit, native] = waysOf(one, false);
      const build = native.build?.isStopped ? `멈춤 ${native.build.detail}` : `됨 경고 ${native.build?.warnings}`;
      return [one.id, run.run?.output, jit.run?.output, build, native.run?.output ?? "없음"].join(" | ");
    });
    expect(lines.join("\n")).toBe(COMPAT_TABLE.trim());
    // bun run 에는 빌드 단계가 없고, JIT 실행 파일의 경고 수는 적어 두지 않았으니 말하지 않는다
    for (const one of CASES) {
      expect(waysOf(one, false)[0].build).toBeNull();
      expect(waysOf(one, false)[1].build?.warnings).toBeUndefined();
    }
  });

  test("멈춘 때와 조용히 달라진 때를 가른다", () => {
    const verdicts = Object.fromEntries(CASES.map((one) => [one.id, waysOf(one, false).slice(1).map((way) => verdictOf(one, way))]));
    expect(verdicts).toEqual({
      "type-error": ["same", "build-stop"], "wrong-type": ["same", "same"], "patch-always": ["same", "build-stop"], "patch-maybe": ["same", "run-error"],
      "late-import": ["same", "run-error"], "side-file": ["run-error", "run-error"], dotenv: ["same", "silent"], macro: ["same", "build-stop"],
    });
  });

  test("고친 결과는 재 본 두 가지에만 있고, 고치면 기계어 칸만 바뀐다", () => {
    expect(CASES.filter(({ fix }) => fix).map(({ id, fix }) => [id, fix!.flag, fix!.output])).toEqual([
      ["late-import", "--aot-allow-code-from-disk", "나중에 놓은 파일"], ["side-file", "--asset ./t.txt", "안녕"],
    ]);
    for (const id of ["late-import", "side-file"]) {
      const [before, after] = [waysOf(caseOf(id), false), waysOf(caseOf(id), true)];
      expect(after.slice(0, 2)).toEqual(before.slice(0, 2));
      expect(verdictOf(caseOf(id), after[2])).toBe("same");
      // 옵션을 붙인 빌드의 경고는 적어 두지 않았다
      expect(after[2].build?.warnings).toBeUndefined();
    }
    expect(explainCase(caseOf("late-import"), true)).toContain("61.9MB에서 68.4MB");
    expect(() => waysOf(caseOf("dotenv"), true)).toThrow(/재지 않은/);
    expect(explainCase(caseOf("dotenv"), false)).toBe("빌드도 되고 실행도 되는데 값만 비어 있어요. 경고도 없었어요.");
  });
});

test.describe("요청 견주기 도판", () => {
  test("키보드만으로 서버를 고르고 밀대를 끝까지 옮기면 값과 한 줄이 따라 바뀐다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: RACE });
    const slider = lab.getByRole("slider", { name: "켠 뒤 지난 시간" });
    const pick = lab.getByRole("group", { name: "서버" });
    await expect(pick.getByRole("radio", { name: "Fastify" })).toBeChecked();
    await expect(slider).toHaveValue("1");
    await pick.getByRole("radio", { name: "Fastify" }).focus();
    for (const [i, server] of SERVERS.entries()) {
      if (i > 0) await page.keyboard.press("ArrowRight");
      await expect(pick.getByRole("radio", { name: server.name })).toBeChecked();
      await slider.focus();
      await page.keyboard.press("Home");
      for (let second = 1; second <= LAST_SECOND; second++) {
        if (second > 1) await page.keyboard.press("ArrowRight");
        await expect(slider).toHaveValue(String(second));
        await expect(lab.getByRole("status")).toHaveText(explainRace(server, second, false));
        for (const lane of lanesAt(server, second, false)) {
          const row = lab.locator(`[data-lane='${lane.id}']`);
          await expect(row).toContainText(`${lane.count.toLocaleString("en-US")}개`);
          await expect(row.getByText("앞섬")).toHaveCount(lane.isAhead ? 1 : 0);
        }
        expect(await slider.getAttribute("aria-valuetext")).toBe(`${second}초, ${lanesAt(server, second, false).map(laneText).join(", ")}`);
        await expect(lab.locator("[data-gap][data-reached]")).toHaveCount(second);
      }
      await page.keyboard.press("ArrowRight");
      await expect(slider).toHaveValue(String(LAST_SECOND));
      await pick.getByRole("radio", { name: server.name }).focus();
    }
    diag.assertClean("요청 견주기 도판");
  });

  test("--bytecode를 켜면 셋째 줄이 나타난다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: RACE });
    const toggle = lab.getByRole("checkbox", { name: "JIT 실행 파일에 --bytecode 붙이기" });
    await expect(toggle).not.toBeChecked();
    await expect(lab.locator("[data-lane]")).toHaveCount(2);
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(lab.locator("[data-lane]")).toHaveCount(3);
    await expect(lab.getByRole("status")).toHaveText(explainRace(serverOf("fastify"), 1, true));
    await page.keyboard.press("Space");
    await expect(lab.locator("[data-lane]")).toHaveCount(2);
  });

  test("돌려 보기는 저절로 가고, 다시 누르면 멈추고, 15초에서 끝난다", async ({ page }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: RACE });
    const slider = lab.getByRole("slider");
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    await expect(slider).toHaveValue("3");
    await lab.getByRole("button", { name: "멈추기" }).press("Enter");
    const stopped = await slider.inputValue();
    await page.waitForTimeout(1500);
    await expect(slider).toHaveValue(stopped);
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    await expect(slider).toHaveValue(String(LAST_SECOND));
    await expect(lab.getByRole("button", { name: PLAY })).toBeVisible();
    await expect(lab.getByRole("status")).toHaveText("JIT이 앞질렀어요. 앞지른 때는 잴 때마다 달랐어요.");
    // 끝에서 다시 누르면 처음부터 간다
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    await expect(slider).toHaveValue("2");
  });

  test("움직임을 줄이면 바로 15초로 가고, 움직이는 것이 없다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: RACE });
    await lab.scrollIntoViewIfNeeded();
    await lab.getByRole("button", { name: PLAY }).press("Enter");
    expect(await lab.getByRole("slider").inputValue()).toBe(String(LAST_SECOND));
    const ways = page.getByRole("figure", { name: WAYS });
    await ways.getByRole("radio", { name: caseOf("side-file").name }).focus();
    await page.keyboard.press("Space");
    for (const figure of [lab, ways]) expect(await figure.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
  });

  test("막대 끝의 자리가 값의 비율과 같고, 밀대와 차이 그림의 초가 나란하다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: RACE });
    for (const second of [1, 8, 15]) {
      await lab.getByRole("slider").fill(String(second));
      for (const lane of lanesAt(serverOf("fastify"), second, false)) {
        const share = await lab.locator(`[data-lane='${lane.id}']`).evaluate((el) => {
          const track = el.querySelector(".bun-track")!.getBoundingClientRect();
          return ((el.querySelector(".bun-tape")!.getBoundingClientRect().right - track.left) / track.width) * 100;
        });
        expect(Math.abs(share - lane.share), `${lane.id} ${second}초`).toBeLessThan(0.5);
      }
      const [pin, thumb] = await lab.evaluate((el, n) => {
        const box = el.querySelector(`[data-gap="${n}"]`)!.getBoundingClientRect();
        const input = el.querySelector<HTMLInputElement>("input[type=range]")!.getBoundingClientRect();
        const size = parseFloat(getComputedStyle(el.querySelector(".bun-slider")!).getPropertyValue("--thumb")) * parseFloat(getComputedStyle(document.documentElement).fontSize);
        return [box.left + box.width / 2, input.left + size / 2 + ((input.width - size) * (n - 1)) / 14];
      }, second);
      expect(Math.abs(pin - thumb), `${second}초`).toBeLessThan(1.5);
    }
  });
});

test.describe("세 방식 도판", () => {
  test("키보드만으로 여덟 조각을 고르면 세 줄의 글자가 계산과 같다", async ({ page, diag }) => {
    await page.goto(POST);
    await waitForHydration(page);
    const lab = page.getByRole("figure", { name: WAYS });
    await expect(lab.getByRole("radio", { name: caseOf("dotenv").name, exact: true })).toBeChecked();
    await lab.getByRole("radio", { name: CASES[0].name, exact: true }).focus();
    await page.keyboard.press("Space");
    for (const [i, one] of CASES.entries()) {
      if (i > 0) await page.keyboard.press("ArrowRight");
      await expect(lab.getByRole("radio", { name: one.name, exact: true })).toBeChecked();
      const check = async (isFixed: boolean) => {
        await expect(lab.getByRole("status")).toHaveText(explainCase(one, isFixed));
        for (const way of waysOf(one, isFixed)) {
          const row = lab.locator(`[data-way='${way.id}']`);
          await expect(row.locator("[data-stage='build']")).toHaveCount(way.build ? 1 : 0);
          if (way.build?.isStopped) await expect(row.locator("[data-stage='build']")).toContainText("멈춤");
          await expect(row.locator("[data-stage='run']")).toContainText(way.run ? way.run.output : "실행할 파일이 없어요");
          if (way.id !== "run") await expect(row.locator(".bun-stamp")).toHaveText(VERDICTS[verdictOf(one, way)]);
        }
      };
      await check(false);
      const fix = lab.getByRole("button", { name: "고쳐서 다시" });
      await expect(fix).toHaveCount(one.fix ? 1 : 0);
      if (one.fix) {
        await fix.press("Enter");
        await check(true);
        await lab.getByRole("button", { name: "고치기 전으로" }).press("Enter");
        await check(false);
        await lab.getByRole("radio", { name: one.name, exact: true }).focus();
      }
    }
    diag.assertClean("세 방식 도판");
  });

  test("잰 조건과 여덟 줄 표가 있다", async ({ page }) => {
    await page.goto(POST);
    const lab = page.getByRole("figure", { name: WAYS });
    await expect(lab.getByText(WAYS_NOTE)).toBeVisible();
    await lab.getByText("여덟 가지를 표로 보기").click();
    await expect(lab.locator("details tbody tr")).toHaveCount(CASES.length);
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
        // 본문 표의 이름, 숫자, 단위가 줄 가운데서 끊기지 않는다(긴 코드 이름은 빼고)
        expect(await page.locator(".lab-prose > div > table :is(td, th)").evaluateAll((cells) => cells.flatMap((cell) => {
          const cut: string[] = [];
          const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) {
            const node = walk.currentNode as Text;
            if (node.parentElement?.closest("code")) continue;
            for (const word of node.data.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, word.index);
              range.setEnd(node, word.index + word[0].length);
              if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) cut.push(word[0]);
            }
          }
          return cut;
        }))).toEqual([]);
        const race = page.getByRole("figure", { name: RACE });
        await race.getByRole("checkbox").check({ force: true });
        for (const { name } of SERVERS) {
          await race.getByRole("radio", { name }).check({ force: true });
          for (const second of [1, 7, 15]) {
            await race.getByRole("slider").fill(String(second));
            await fits(`${name} ${second}초`);
            // 막대 끝의 이름표와 초 숫자가 줄 밖으로 나가지 않는다
            expect(await race.locator(".bun-track").evaluateAll((tracks) => tracks.flatMap((track) => {
              const edge = track.getBoundingClientRect();
              return [...track.parentElement!.querySelectorAll(".bun-tag, .bun-mark b")].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && (r.left < edge.left - 1 || r.right > edge.right + 1)).map((r) => `${r.left}~${r.right}`);
            })), `${name} ${second}초`).toEqual([]);
          }
        }
        const ways = page.getByRole("figure", { name: WAYS });
        for (const one of CASES) {
          await ways.getByRole("radio", { name: one.name, exact: true }).check({ force: true });
          if (one.fix) await ways.getByRole("button", { name: "고쳐서 다시" }).click();
          await fits(one.name);
          // 결과 글자가 칸을 넘거나 도장과 겹치지 않는다
          expect(await ways.locator("[data-stage], .bun-way-head").evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent)), one.name).toEqual([]);
        }
        for (const figure of [race, ways]) await figure.locator("summary").click();
        // 표의 숫자와 단위가 줄 가운데서 끊기지 않는다
        expect(await page.locator(".bun-table :is(td, th)").evaluateAll((cells) => cells.filter((cell) => {
          const text = cell.textContent ?? "";
          if (!/^[\d,]+개$/.test(text) && !cell.hasAttribute("data-whole")) return false;
          const range = document.createRange();
          range.selectNodeContents(cell);
          return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
        }).map((cell) => cell.textContent))).toEqual([]);
        await fits("표를 편 뒤");
        expect(await seriousA11yViolations(page)).toEqual([]);
      });
    }
  }
});

test.describe("글", () => {
  test("잰 값, 하지 않은 것, 원문 링크가 있고 초안의 흔적은 없다", async ({ page }) => {
    await page.goto(POST);
    const prose = page.locator(".lab-prose");
    for (const text of ["245", "93", "4.4배 느림", "돌려 보지 않았어요", "실험적인 기능"]) await expect(prose).toContainText(text);
    await expect(prose.locator('a[href="https://bun.com/blog/bun-v1.5"]').first()).toBeVisible();
    await expect(prose).not.toContainText("**");
    // 단위와 명령 이름이 대문자로 바뀌어 보이지 않는다
    expect(await prose.locator("table").first().locator("th").nth(1).innerText()).toBe("bun run (ms)");
  });

  test("언급한 글, 지식 그래프, 사이트맵, RSS에 나온다", async ({ page, request }) => {
    const post = blogs.find(({ slug }) => slug === SLUG)!;
    expect(post.draft).toBe(false);
    const doc = { kind: "post" as const, slug: SLUG, title: post.title, summary: "", href: POST, terms: post.tags };
    expect(topicsFor(doc).map(({ id }) => id)).toContain("typescript");
    expect(buildGraph([doc]).nodes.map(({ id }) => id)).toContain(`post:${SLUG}`);
    expect(post.links).toContain("rattle-tests-vs-proofs-explained");
    await page.goto("/blog/rattle-tests-vs-proofs-explained");
    await expect(page.getByRole("region", { name: "이 글을 언급한 글" }).locator(`a[href="${POST}"]`)).toHaveCount(1);
    await page.goto("/graph");
    await expect(page.locator(`section[aria-labelledby=graph-index] a[href="${POST}"]`)).toHaveCount(1);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(`${PRODUCTION_ORIGIN}${POST}`);
    // 리더에서는 도판 대신 같은 값의 표를 준다
    const rss = await (await request.get("/rss.xml")).text();
    const item = rss.split("<item>").find((part) => part.includes(`<link>${PRODUCTION_ORIGIN}${POST}</link>`)) ?? "";
    for (const text of [RACE_NOTE, WAYS_NOTE, ...CASES.map(({ name }) => name), ...SERVERS.map((server) => explainRace(server, LAST_SECOND, false))]) expect(item).toContain(text);
    for (const { counts } of SERVERS) for (const row of Object.values(counts)) for (const second of RACE_SECONDS) expect(item).toContain(`<td>${row[second - 1].toLocaleString("en-US")}개</td>`);
  });
});

test.describe("스크립트가 꺼진 화면", () => {
  test.use({ javaScriptEnabled: false });

  test("멈춘 그림, 글, 표만으로 두 도판의 뜻이 전해진다", async ({ page }) => {
    await page.goto(POST);
    const race = page.getByRole("figure", { name: RACE });
    await expect(race.locator("[data-lane]")).toHaveCount(2);
    await expect(race.locator(".bun-tape").first()).toBeVisible();
    for (const role of ["slider", "radio", "checkbox", "button"] as const) await expect(race.getByRole(role)).toHaveCount(0);
    for (const server of SERVERS) await expect(race.locator("noscript p")).toContainText(VERSUS[server.id]);
    await race.locator("summary").click();
    await expect(race.locator("details tbody tr")).toHaveCount(9);
    const ways = page.getByRole("figure", { name: WAYS });
    await expect(ways.getByText(explainCase(caseOf("dotenv"), false))).toBeVisible();
    await expect(ways.locator("[data-way]")).toHaveCount(3);
    await expect(ways.getByRole("radio")).toHaveCount(0);
    await ways.locator("summary").click();
    await expect(ways.locator("details tbody tr")).toHaveCount(CASES.length);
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
  for (const marker of [PLAY, "여덟 가지를 표로 보기"]) {
    expect(other).not.toContain(marker);
    const holders = own.filter((body) => body.includes(marker));
    expect(holders.length, marker).toBeGreaterThan(0);
    for (const body of holders) {
      test.info().annotations.push({ type: "gzip", description: `${marker}: ${gzipSync(body).length}바이트` });
      expect(gzipSync(body).length, marker).toBeLessThanOrEqual(10 * 1024);
    }
  }
});
