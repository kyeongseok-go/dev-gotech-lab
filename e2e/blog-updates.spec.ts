/** 수정일과 고친 기록 — 형식 검사, 그리고 화면·JSON-LD·사이트맵이 같은 날짜를 말하는지 */
import { lastModified, updateProblems } from "../src/lib/post-updates";
import { PRODUCTION_ORIGIN, blogs } from "./support/site";
import { expect, test } from "./support/fixtures";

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

  test("마지막 수정일은 고친 적이 없으면 발행일이다", () => {
    expect(lastModified(post)).toBe(post.date);
    expect(lastModified({ ...post, updated: day("2026-12-20") })).toBe(day("2026-12-20"));
  });
});

test("화면·JSON-LD·사이트맵의 수정일이 같다", async ({ page, request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const lastmod = new Map([...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));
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
