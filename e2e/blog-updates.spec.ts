/** 수정일과 고친 기록 — 형식 검사, 그리고 화면·JSON-LD·사이트맵이 같은 날짜를 말하는지 */
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChangeLog, UpdatedLink } from "../src/components/blog/change-log";
import { lastModified, parseDay, publishProblems, todayInSeoul, updateProblems } from "../src/lib/post-updates";
import { PRODUCTION_ORIGIN, blogs } from "./support/site";
import { expect, gotoReady, horizontalOverflow, test } from "./support/fixtures";

const day = (d: string) => `${d}T00:00:00.000Z`;
const post = { date: day("2026-04-11"), changes: [] as { date: string; note: string }[] };

test.describe("형식 검사", () => {
  test("고치지 않은 글과 제대로 적은 글은 통과한다", () => {
    expect(updateProblems(post)).toEqual([]);
    const changes = [{ date: day("2026-12-01"), note: "비용 표 갱신" }, { date: day("2026-12-20"), note: "버전 정정" }];
    expect(updateProblems({ ...post, updated: day("2026-12-20"), changes })).toEqual([]);
  });

  test("무엇을 고쳤는지 없이 날짜만 바꾸면 막는다", () => {
    expect(updateProblems({ ...post, updated: day("2026-12-20") })).toHaveLength(1);
  });

  test("changes 만 있거나, 날짜가 서로 다르거나, 발행일보다 이르면 막는다", () => {
    const changes = [{ date: day("2026-12-20"), note: "정정" }];
    expect(updateProblems({ ...post, changes })).toHaveLength(1);
    expect(updateProblems({ ...post, updated: day("2026-12-21"), changes })).toHaveLength(1);
    const early = [{ date: day("2026-01-01"), note: "정정" }];
    expect(updateProblems({ ...post, updated: day("2026-01-01"), changes: early })).toHaveLength(1);
  });

  test("날짜는 YYYY-MM-DD 만, 달력에 있는 날만 받는다", () => {
    expect(parseDay("2026-12-20")).toBe(day("2026-12-20"));
    for (const wrong of ["2026-2-3", "2026/12/20", "2026-12-20T09:00:00", "Dec 20 2026", "2026-02-30", "2026-13-01"]) expect(parseDay(wrong), wrong).toBeNull();
  });

  test("오늘은 한국 시각으로 따지고, 그보다 뒤의 날짜는 막는다", () => {
    expect(todayInSeoul(new Date("2026-12-22T14:59:00Z"))).toBe("2026-12-22");
    expect(todayInSeoul(new Date("2026-12-22T15:00:00Z"))).toBe("2026-12-23");
    const edited = { ...post, updated: day("2026-12-23"), changes: [{ date: day("2026-12-23"), note: "정정" }] };
    expect(updateProblems(edited, "2026-12-23")).toEqual([]);
    expect(updateProblems(edited, "2026-12-22")).toHaveLength(1);
    expect(publishProblems({ date: day("2026-12-23"), draft: false }, "2026-12-22")).toHaveLength(1);
    expect(publishProblems({ date: day("2026-12-23"), draft: true }, "2026-12-22")).toEqual([]);
  });

  test("마지막 수정일은 고친 적이 없으면 발행일이다", () => {
    expect(lastModified(post)).toBe(post.date);
    expect(lastModified({ ...post, updated: day("2026-12-20") })).toBe(day("2026-12-20"));
  });
});

test("화면·JSON-LD·사이트맵의 수정일이 같다", async ({ page, request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const lastmod = new Map([...xml.matchAll(/<loc>([^<]+)<\/loc>\s*(?:<xhtml:link[^>]*\/>\s*)*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));
  for (const b of blogs) {
    const want = lastModified(b);
    expect(lastmod.get(`${PRODUCTION_ORIGIN}/blog/${b.slug}`), `${b.slug} 사이트맵`).toBe(want);
    await page.goto(`/blog/${b.slug}`);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const posting = ld.flatMap((t) => JSON.parse(t)).find((d) => d["@type"] === "BlogPosting");
    expect(posting.dateModified, `${b.slug} JSON-LD`).toBe(want);
    expect(posting.datePublished, b.slug).toBe(b.date);

    const shown = page.locator("main header").first().getByText("고침");
    const log = page.getByRole("region", { name: "고친 기록" });
    if (!b.updated) {
      await expect(shown, b.slug).toHaveCount(0);
      await expect(log, b.slug).toHaveCount(0);
      continue;
    }
    await expect(shown.locator(`time[datetime="${want}"]`)).toBeVisible();
    await expect(log.locator("li")).toHaveCount(b.changes.length);
    for (const c of b.changes) await expect(log).toContainText(c.note);
  }
});

/** Playwright 는 테스트가 읽는 .tsx 를 자기 방식의 객체로 바꾼다. 그것을 React 요소로 되돌린다 */
interface PlaywrightJsx { __pw_type: "jsx"; type: string; props: { children?: unknown }; key?: string }
const toReact = (node: unknown): ReactNode => {
  if (Array.isArray(node)) return node.map(toReact);
  if (typeof node !== "object" || node === null || !("__pw_type" in node)) return node as ReactNode;
  const { type, props: { children, ...props }, key } = node as PlaywrightJsx;
  return createElement(type, { ...props, key }, ...[children].flat().map(toReact));
};

// 기록이 여러 줄인 글이 아직 없어, 고친 기록이 없는 글에 예시 값을 넣어 확인한다
test("고친 날짜를 누르면 고친 기록으로 가고, 기록은 최신순으로 모두 나온다", async ({ page }) => {
  const changes = [{ date: day("2026-05-01"), note: "비용 표 갱신" }, { date: day("2026-12-20"), note: "버전 정정" }];
  const html = renderToStaticMarkup(createElement("div", null, toReact(UpdatedLink({ date: day("2026-12-20") })), toReact(ChangeLog({ changes }))));
  await page.setViewportSize({ width: 320, height: 700 });
  const untouched = blogs.find((b) => b.changes.length === 0);
  if (!untouched) throw new Error("고친 기록이 없는 글이 없습니다");
  await gotoReady(page, `/blog/${untouched.slug}`);
  await page.locator("#article-body").evaluate((el, markup) => el.insertAdjacentHTML("afterend", markup), html);

  const log = page.getByRole("region", { name: "고친 기록" });
  await expect(log.getByRole("listitem")).toHaveText(["2026.12.20버전 정정", "2026.05.01비용 표 갱신"]);
  await expect(log.locator("time").first()).toHaveAttribute("datetime", day("2026-12-20"));
  await page.getByRole("link", { name: "고침 2026.12.20" }).click();
  await expect(page).toHaveURL(/#changes$/);
  await expect(log.getByRole("heading")).toBeInViewport();
  expect((await horizontalOverflow(page)).overflow).toBeLessThanOrEqual(0);
  expect(ChangeLog({ changes: [] })).toBeNull();
});
