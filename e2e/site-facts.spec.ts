/** 바깥 서비스의 이름과 주소처럼 여러 파일에 흩어져 적히는 사실이 서로 어긋나지 않는지 */
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "./support/fixtures";
import { blogs, projects, showcase } from "./support/site";

const ROOT = path.resolve(__dirname, "..");
const PDF_SERVICE = { name: "PDF 링크공유기", oldName: "(옛 이름 SafeShare)", url: "https://pdf-link-share.pages.dev/", oldHost: "pdfweblink" };

const filesIn = (dir: string) =>
  fs.readdirSync(path.join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(mdx|json|ts|tsx)$/.test(f.name))
    .map((f) => path.join(f.parentPath, f.name));

test("PDF 링크공유기의 옛 주소가 어디에도 남지 않는다", () => {
  const stale = [...filesIn("content"), ...filesIn("src")].filter((f) => fs.readFileSync(f, "utf8").includes(PDF_SERVICE.oldHost));
  expect(stale.map((f) => path.relative(ROOT, f))).toEqual([]);
});

test("PDF 링크공유기: 프로젝트와 쇼케이스가 같은 이름과 주소를 쓰고, 옛 이름은 한 번만 알린다", async ({ page }) => {
  const project = projects.find((p) => p.slug === "safe-share")!;
  const item = showcase.find((s) => s.slug === "safeshare")!;
  expect([project.demoUrl, item.externalUrl]).toEqual([PDF_SERVICE.url, PDF_SERVICE.url]);
  for (const doc of [project, item]) expect(doc.title).toContain(PDF_SERVICE.name);
  for (const route of ["/projects/safe-share", "/showcase/safeshare"]) {
    await page.goto(route);
    // 아래쪽 "개발 기록"에는 그때 이름을 쓴 글 제목이 그대로 나오므로 괄호 표기만 센다
    expect((await page.locator("main").innerText()).split(PDF_SERVICE.oldName).length - 1, route).toBe(1);
  }
});

test("SafeShare 개발기는 그때 이름을 살리고, 맨 앞에서 지금 이름과 주소를 알린다", async ({ page }) => {
  const post = blogs.find((b) => b.slug === "safeshare-dev-story")!;
  expect(post.title).toContain("SafeShare");
  await page.goto(`/blog/${post.slug}`);
  const first = page.locator(".lab-prose > :first-child");
  await expect(first).toContainText(PDF_SERVICE.name);
  await expect(first.getByRole("link")).toHaveAttribute("href", PDF_SERVICE.url);
});
