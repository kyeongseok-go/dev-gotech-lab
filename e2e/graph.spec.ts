/** 지식 그래프 — 데이터 계약(주제 사전·연결·결정적 배치)과 화면 동작(검색·선택·주소·필터·색인) */
import { buildGraph, neighborsOf, normalizeTerm, topicsFor, type SourceDoc } from "../src/lib/graph/build-graph";
import { HOME, nearestTurn, projector } from "../src/lib/graph/camera";
import { searchNodes } from "../src/lib/graph/search";
import { blogs, draftBlogs, noteRoutes, notes, projects } from "./support/site";
import { expect, seriousA11yViolations, settleAnimations, test, waitForHydration } from "./support/fixtures";

const post = (slug: string, terms: string[]): SourceDoc => ({
  kind: "post", slug, title: `글 ${slug}`, summary: "", href: `/blog/${slug}`, terms,
});
const card = (slug: string, title: string): SourceDoc => ({
  kind: "card", slug, title, summary: "", href: `/card-news/${slug}`, terms: [],
});

test.describe("데이터", () => {
  test("태그 표기가 달라도 같은 주제로 묶는다", () => {
    expect(normalizeTerm("Tailwind CSS v4")).toBe("tailwind css");
    expect(normalizeTerm("Next.js 14")).toBe("next.js");
    const ids = (terms: string[]) => topicsFor(post("a", terms)).map((t) => t.id);
    expect(ids(["ClaudeCode"])).toEqual(ids(["Claude Code"]));
    expect(ids(["없는태그"])).toEqual([]);
  });

  test("카드는 낱말 단위로만 주제에 걸린다", () => {
    expect(topicsFor(card("1", "Fragments of storage")).map((t) => t.id)).not.toContain("rag");
    expect(topicsFor(card("2", "New RAG pipeline")).map((t) => t.id)).toContain("rag");
  });

  test("주제 없는 카드는 빼고, 글은 남기고, 중복 연결은 하나로 합친다", () => {
    const graph = buildGraph([post("a", ["RAG"]), post("b", []), card("1", "아무 관련 없는 소식")], [["post:a", "post:b"], ["post:b", "post:a"]]);
    expect(graph.nodes.map((n) => n.id)).toEqual(["topic:rag", "post:a", "post:b"]);
    expect(graph.links).toEqual([[0, 1], [1, 2]]);
    expect(neighborsOf(graph)).toEqual([[1], [0, 2], [1]]);
  });

  test("배치는 매번 같고 반지름 1 안에 들어온다", () => {
    const docs = Array.from({ length: 12 }, (_, i) => post(String(i), i % 2 ? ["RAG"] : ["MCP"]));
    const graph = buildGraph(docs);
    expect(buildGraph(docs)).toEqual(graph);
    for (const n of graph.nodes) expect(Math.hypot(...n.pos)).toBeLessThanOrEqual(1.01);
    expect(new Set(graph.nodes.map((n) => n.pos.join())).size).toBe(graph.nodes.length);
  });

  test("모든 공개 글은 주제가 하나 이상 있다", () => {
    const orphans = blogs.filter((b) => topicsFor(post(b.slug, b.tags)).length === 0).map((b) => `${b.slug}: ${b.tags.join(", ")}`);
    expect(orphans, "src/lib/graph/topics.ts 에 별칭을 추가하세요").toEqual([]);
  });

  test("화면 가운데는 카메라가 보는 점이고, 가까운 점이 더 크다", () => {
    const project = projector({ ...HOME, yaw: 0, pitch: 0 }, 800, 600);
    expect(project([0, 0, 0])).toMatchObject({ x: 400, y: 300 });
    expect(project([0, 0, 0.8]).scale).toBeGreaterThan(project([0, 0, -0.8]).scale);
  });

  test("처음 위치로 돌아갈 때 가장 가까운 방향으로 돈다", () => {
    const turns = 3 * 2 * Math.PI;
    expect(nearestTurn(HOME.yaw, HOME.yaw + turns + 0.2)).toBeCloseTo(HOME.yaw + turns);
    expect(nearestTurn(HOME.yaw, HOME.yaw - 0.2)).toBeCloseTo(HOME.yaw);
  });

  test("검색은 띄어쓰기를 무시하고 주제를 먼저 보여 준다", () => {
    const { nodes } = buildGraph([post("a", ["Claude Code"])]);
    expect(nodes[searchNodes(nodes, "claudecode")[0]].id).toBe("topic:claude-code");
    expect(searchNodes(nodes, "   ")).toEqual([]);
  });
});

test.describe("노트", () => {
  /** 공개하기로 정한 노트. 다른 문서가 딸려 오지 않게 이름까지 고정한다 */
  const PUBLIC_NOTES = [
    "ccusage-statusline-overload", "claude-code-context-loading", "claude-code-subagents", "image-to-video-pipeline",
    "safe-config-change", "thin-wrapper-skill", "trust-boundary-double-check",
  ];

  test("정한 7편만 공개하고, 위키 링크 문법이 남지 않는다", () => {
    expect(notes.map((n) => n.slug).sort()).toEqual(PUBLIC_NOTES);
    for (const n of notes) expect(JSON.stringify(n), n.slug).not.toContain("[[");
  });

  test("노트마다 주제가 있고, 공개 글이나 프로젝트로 이어진다", () => {
    for (const n of notes) {
      expect(topicsFor({ ...post(n.slug, n.tags), kind: "note" }).length, `${n.slug}: src/lib/graph/topics.ts 에 별칭을 추가하세요`).toBeGreaterThan(0);
      expect(n.related.some((id) => /^(post|project):/.test(id)), n.slug).toBe(true);
    }
  });

  test("그래프에서 노트를 고르면 요약이 나오고, 노트를 읽고 이어진 글로 간다", async ({ page, diag }) => {
    const note = notes.find((n) => n.slug === "claude-code-subagents")!;
    await page.goto("/graph");
    await waitForHydration(page);
    const search = page.getByRole("combobox", { name: "그래프에서 찾기" });
    await search.fill(note.title);
    await search.press("Enter");
    const panel = page.getByRole("region", { name: "선택한 항목" });
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(note.title);
    await expect(panel).toContainText(note.summary);
    await panel.getByRole("link", { name: "노트 읽기" }).click();
    await expect(page).toHaveURL(new RegExp(`/graph/${note.slug}$`));
    await expect(page.locator("h1")).toHaveText(note.title);
    const next = page.getByRole("region", { name: "이어서 읽기" }).getByRole("link");
    await expect(next).toHaveCount(note.related.length);
    await page.locator('section[aria-labelledby="note-related"] a[href^="/blog/"]').first().click();
    await expect(page).toHaveURL(/\/blog\//);
    diag.assertClean("노트 읽기");
  });

  test("노트에서 그래프로 돌아가면 그 노트가 골라져 있다", async ({ page }) => {
    await page.goto(noteRoutes[0]);
    await waitForHydration(page);
    await page.getByRole("link", { name: "그래프에서 보기" }).click();
    await expect(page.getByRole("region", { name: "선택한 항목" }).getByRole("heading", { level: 2 })).toHaveText(notes[0].title);
  });

  test("노트마다 제목과 대표 주소가 있고, 블로그 목록과 RSS 에는 섞이지 않는다", async ({ page }) => {
    for (const n of notes) {
      await page.goto(`/graph/${n.slug}`);
      await expect(page).toHaveTitle(new RegExp(`^${n.title}`));
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/graph/${n.slug}$`));
    }
    for (const list of ["/blog", "/rss.xml"]) {
      const text = await (await page.request.get(list)).text();
      for (const route of noteRoutes) expect(text, list).not.toContain(route);
    }
    expect((await page.request.get("/graph/no-such-note")).status()).toBe(404);
  });
});

test.describe("화면", () => {
  test("검색 → 선택 → 주소 → 새로고침 유지 → 글로 이동", async ({ page, diag }) => {
    await page.goto("/graph");
    await waitForHydration(page);
    const search = page.getByRole("combobox", { name: "그래프에서 찾기" });
    await search.fill("RAG");
    await expect(page.getByRole("listbox")).toBeVisible();
    await search.press("Enter");
    const panel = page.getByRole("region", { name: "선택한 항목" });
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText("RAG · 임베딩");
    await expect(page).toHaveURL(/node=topic%3Arag/);

    await page.reload();
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText("RAG · 임베딩");
    await panel.getByRole("button", { name: /RAG보다 Wiki/ }).click();
    await panel.getByRole("link", { name: "글 읽기" }).click();
    await expect(page).toHaveURL(/\/blog\/karpathy-wiki-series-01/);
    diag.assertClean("/graph 탐색");
  });

  test("없는 노드 주소는 첫 화면으로 열린다", async ({ page, diag }) => {
    await page.goto("/graph?node=topic:nope");
    await waitForHydration(page);
    await expect(page.getByRole("region", { name: "시작할 주제" })).toBeVisible();
    diag.assertClean("/graph?node=nope");
  });

  test("그래프의 점을 눌러 고르고, 종류를 끄면 선택이 풀린다", async ({ page }) => {
    await page.goto("/graph");
    await waitForHydration(page);
    await page.getByRole("button", { name: "회전 멈추기" }).click();
    const canvas = page.getByRole("img", { name: /3차원/ });
    const box = (await canvas.boundingBox())!;
    const panel = page.getByRole("region", { name: "선택한 항목" });
    // 점 위치는 배치에 따라 달라지므로 가운데부터 넓혀 가며 처음 걸리는 점을 누른다
    for (let r = 0; r < 160 && !(await panel.isVisible()); r += 12) {
      await canvas.click({ position: { x: box.width / 2 + r * Math.cos(r), y: box.height / 2 + r * Math.sin(r) } });
    }
    await expect(panel).toBeVisible();
    const chips = page.getByRole("group", { name: "표시할 종류" }).getByRole("button");
    for (const chip of await chips.all()) await chip.click();
    await expect(page.getByRole("region", { name: "시작할 주제" })).toBeVisible();
    await expect(page).not.toHaveURL(/node=/);
  });

  test("패널에서 고르면 새 제목으로 초점이 가고 스크롤이 맨 위로 온다", async ({ page }) => {
    await page.goto("/graph?node=topic:llm");
    await waitForHydration(page);
    const panel = page.getByRole("region", { name: "선택한 항목" });
    await expect(panel).toBeVisible();
    const last = panel.getByRole("button").last();
    await last.focus();
    await page.keyboard.press("Enter");
    const heading = panel.getByRole("heading", { level: 2 });
    await expect(heading).not.toHaveText("AI · LLM");
    await expect(heading).toBeFocused();
    expect(await panel.evaluate((el) => el.scrollTop)).toBe(0);
  });

  test("메뉴로 다시 들어오면 선택이 풀리고, 뒤로 가면 돌아온다", async ({ page }) => {
    await page.goto("/graph?node=topic:rag");
    await waitForHydration(page);
    const picked = page.getByRole("region", { name: "선택한 항목" });
    await expect(picked).toBeVisible();
    await page.getByRole("banner").getByRole("link", { name: "지식 그래프" }).click();
    await expect(page).not.toHaveURL(/node=/);
    await expect(page.getByRole("region", { name: "시작할 주제" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/node=/);
    await expect(picked).toBeVisible();
  });

  test("휠은 페이지를 스크롤한다(그래프가 가로채지 않는다)", async ({ page }) => {
    await page.goto("/graph");
    await waitForHydration(page);
    await page.getByRole("img", { name: /3차원/ }).hover();
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  });

  test("선택한 상태도 접근성 위반이 없다", async ({ page }) => {
    await page.goto("/graph?node=topic:claude-code");
    await expect(page.getByRole("region", { name: "선택한 항목" })).toBeVisible();
    await settleAnimations(page);
    expect(await seriousA11yViolations(page)).toEqual([]);
  });

  test("스크립트 없이도 색인에 공개 글·프로젝트·노트가 모두 있고 초안은 없다", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/graph");
    const hrefs = await page.locator("section[aria-labelledby=graph-index] a").evaluateAll((els) => els.map((a) => a.getAttribute("href")));
    for (const b of blogs) expect(hrefs).toContain(`/blog/${b.slug}`);
    for (const p of projects) expect(hrefs).toContain(`/projects/${p.slug}`);
    for (const route of noteRoutes) expect(hrefs).toContain(route);
    const html = await page.content();
    for (const d of draftBlogs) expect(html).not.toContain(d.slug);
    await context.close();
  });
});
