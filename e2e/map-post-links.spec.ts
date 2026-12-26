/**
 * AI 도구 지도와 해설 글을 잇는 목록(src/lib/ai-map/post-links.ts).
 * 지도 → 글, 글 → 지도 두 방향이 같은 목록에서 나오고, 틀린 목록은 빌드를 멈춘다.
 */
import { FIELDS } from "../src/lib/ai-map/fields";
import { loadMap } from "../src/lib/ai-map/load";
import { fieldsOfPost, POST_LINKS, relatedPosts } from "../src/lib/ai-map/post-links";
import { fieldTitle } from "../src/lib/ai-map/view";
import { expect, gotoReady, horizontalOverflow, test } from "./support/fixtures";
import { blogs, draftBlogs } from "./support/site";

const map = loadMap();
const all = [...blogs, ...draftBlogs];
const linkedFields = map.fields.filter((f) => POST_LINKS[f.id]);
const emptyFields = map.fields.filter((f) => !POST_LINKS[f.id]);
const linkedPosts = blogs.filter((b) => fieldsOfPost(b.slug).length > 0);

test.describe("잇는 목록", () => {
  const posts = [{ slug: "open", title: "공개 글", draft: false }, { slug: "hidden", title: "초안", draft: true }];
  const fields = [{ id: "coding", tools: [{ id: "codex" }] }, { id: "audio", tools: [{ id: "suno" }] }];
  const link = (over: object = {}) => ({ slug: "open", why: "읽을 까닭", ...over });

  test("맞는 목록이면 적은 순서대로 제목, 까닭, 다룬 도구를 돌려준다", () => {
    expect(relatedPosts("coding", posts, fields, { coding: [link({ tools: ["codex"] })] })).toEqual([
      { href: "/blog/open", title: "공개 글", why: "읽을 까닭", tools: ["codex"] },
    ]);
    expect(relatedPosts("audio", posts, fields, { coding: [link()] })).toEqual([]);
  });

  const wrong: [string, Record<string, ReturnType<typeof link>[]>, RegExp][] = [
    ["없는 글", { coding: [link({ slug: "nowhere" })] }, /coding.*nowhere.*없는 글/],
    ["초안", { coding: [link({ slug: "hidden" })] }, /coding.*hidden.*초안/],
    ["없는 분야", { nowhere: [link()] }, /nowhere.*없는 분야/],
    ["그 분야에 없는 도구", { coding: [link({ tools: ["suno"] })] }, /coding.*open.*suno/],
    ["두 번 적은 글", { coding: [link(), link()] }, /coding.*open.*두 번/],
    ["빈 까닭", { coding: [link({ why: " " })] }, /coding.*open.*까닭/],
    ["글이 없는 빈 분야", { coding: [] }, /coding.*글이 하나도/],
  ];
  for (const [name, links, message] of wrong) {
    test(`다른 분야를 만들 때도 멈춘다: ${name}`, () => {
      expect(() => relatedPosts("audio", posts, fields, links)).toThrow(message);
    });
  }

  test("잘못이 여럿이면 한 번에 모두 알려 준다", () => {
    expect(() => relatedPosts("audio", posts, fields, { nowhere: [link()], coding: [link({ slug: "nope" })] })).toThrow(/nowhere[\s\S]*nope/);
  });

  test("저장소의 목록이 검사를 통과하고, 거꾸로 찾아도 같은 짝이 나온다", () => {
    const forward = map.fields.flatMap((f) => relatedPosts(f.id, all, map.fields).map((p) => `${p.href} ${f.id}`));
    const back = blogs.flatMap((b) => fieldsOfPost(b.slug).map((f) => `/blog/${b.slug} ${f.id}`));
    expect(forward.length).toBeGreaterThan(0);
    expect(back.sort()).toEqual(forward.sort());
  });

  test("글에서 찾은 분야는 지도와 같은 순서이고, 이은 적 없는 글은 비어 있다", () => {
    const order = FIELDS.map((f) => f.id);
    for (const { slug } of linkedPosts) {
      const at = fieldsOfPost(slug).map((f) => order.indexOf(f.id));
      expect(at, slug).toEqual([...at].sort((a, b) => a - b));
    }
    expect(fieldsOfPost("hello-world")).toEqual([]);
  });
});

test("분야 페이지에 이은 글이 까닭과 함께, 다룬 도구 칸에도 나오고, 없는 분야는 칸도 없다", async ({ page, diag }) => {
  for (const field of linkedFields) {
    await page.goto(`/ai-map/${field.id}`);
    const rows = page.getByRole("region", { name: "이 분야를 다룬 글" }).getByRole("listitem");
    const expected = relatedPosts(field.id, all, map.fields);
    await expect(rows, field.id).toHaveCount(expected.length);
    for (const [i, { href, title, why }] of expected.entries()) {
      await expect(rows.nth(i).getByRole("link", { name: title })).toHaveAttribute("href", href);
      await expect(rows.nth(i)).toContainText(why);
    }
    for (const { href, tools } of expected) {
      for (const tool of tools) await expect(page.locator(`[id="${tool}"] a[href="${href}"]`), `${field.id}#${tool}`).toHaveCount(1);
    }
  }
  for (const field of emptyFields) {
    await page.goto(`/ai-map/${field.id}`);
    await expect(page.getByRole("region", { name: "이 분야를 다룬 글" }), field.id).toHaveCount(0);
  }
  diag.assertClean("지도에서 글로");
});

test("글 끝에서 그 분야로 가는 길이 한 번만 나오고, 지도와 상관없는 글에는 없다", async ({ page, diag }) => {
  for (const { slug } of blogs) {
    await page.goto(`/blog/${slug}`);
    const nav = page.getByRole("navigation", { name: "AI 도구 지도" });
    const fields = fieldsOfPost(slug);
    await expect(nav, slug).toHaveCount(fields.length > 0 ? 1 : 0);
    const found = await nav.locator("a").evaluateAll((els) => els.map((e) => [e.getAttribute("href"), e.textContent!.trim()]));
    expect(found, slug).toEqual(fields.map((f) => [`/ai-map/${f.id}`, fieldTitle(f)]));
  }
  diag.assertClean("글에서 지도로");
});

test("글에서 분야로, 분야에서는 줄 어디를 눌러도 다시 그 글로 간다", async ({ page }) => {
  const slug = "tinyasr-korean-in-browser-explained";
  await gotoReady(page, `/blog/${slug}`);
  await page.getByRole("navigation", { name: "AI 도구 지도" }).getByRole("link", { name: "음성·음악 고르는 법" }).click();
  await expect(page).toHaveURL(/\/ai-map\/audio$/);
  await page.getByRole("region", { name: "이 분야를 다룬 글" }).getByRole("listitem").filter({ has: page.locator(`a[href="/blog/${slug}"]`) }).click();
  await expect(page).toHaveURL(new RegExp(`/blog/${slug}$`));
});

test("320px 에서도 두 곳 모두 가로로 넘치지 않고 누르기 쉽다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of [...linkedFields.map((f) => `/ai-map/${f.id}`), ...linkedPosts.map((p) => `/blog/${p.slug}`)]) {
    await page.goto(path);
    expect((await horizontalOverflow(page)).overflow, path).toBeLessThanOrEqual(0);
    const targets = page.getByRole("navigation", { name: "AI 도구 지도" }).locator("a").or(page.getByRole("region", { name: "이 분야를 다룬 글" }).getByRole("listitem"));
    const heights = await targets.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.length, path).toBeGreaterThan(0);
    expect(Math.min(...heights), path).toBeGreaterThanOrEqual(44);
  }
});
