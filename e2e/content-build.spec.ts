/**
 * 콘텐츠 빌드가 잘못된 글에서 멈추는지 — 임시 폴더에 글을 두고 `pnpm content` 의 velite 명령을 그대로 돌린다.
 * 저장소의 content/ 와 .velite 는 건드리지 않는다.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import type { BlogDoc } from "./support/site";

const ROOT = path.resolve(__dirname, "..");
const PRODUCTION = "https://dev-gotech-lab.kugll9606.workers.dev";
const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).scripts as Record<string, string>;
const VELITE_COMMAND = scripts.content.split("&&")[0].trim();

let dir: string;
test.beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "content-build-"));
  for (const name of ["src", "node_modules", "package.json", "tsconfig.json"]) fs.symlinkSync(path.join(ROOT, name), path.join(dir, name));
  fs.copyFileSync(path.join(ROOT, "velite.config.ts"), path.join(dir, "velite.config.ts"));
  for (const name of ["projects", "showcase"]) fs.cpSync(path.join(ROOT, "content", name), path.join(dir, "content", name), { recursive: true });
  fs.mkdirSync(path.join(dir, "content/blog"));
  write("target", { body: "본문" });
  write("draft-post", { draft: true, body: "[아직 없는 글](/blog/later)" });
});
test.afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function write(slug: string, { body = "본문", front = "", draft = false, date = "2026-04-11" }) {
  const head = [`title: ${slug}`, `slug: ${slug}`, `date: ${date}`, `draft: ${draft}`, ...(front ? [front] : [])];
  fs.writeFileSync(path.join(dir, `content/blog/${slug}.mdx`), `---\n${head.join("\n")}\n---\n\n${body}\n`);
}

function build() {
  const env = { ...process.env, PATH: `${path.join(ROOT, "node_modules/.bin")}${path.delimiter}${process.env.PATH}`, NEXT_PUBLIC_SITE_URL: PRODUCTION };
  const run = spawnSync("sh", ["-c", VELITE_COMMAND], { cwd: dir, env, encoding: "utf8" });
  return { code: run.status, output: run.stdout + run.stderr };
}

const linksOf = (slug: string) =>
  (JSON.parse(fs.readFileSync(path.join(dir, ".velite/blogs.json"), "utf8")) as BlogDoc[]).find((b) => b.slug === slug)!.links;

test("여러 표기의 글 링크를 모으고, 링크가 아닌 것은 세지 않는다", () => {
  const good = ["inline", "ref", "single", "expr", "absolute", "nested", "after-fence"];
  for (const slug of good) write(slug, {});
  write("from", {
    body: [
      '[가](/blog/inline "제목") 와 [또](/blog/inline#절), [참조형][r], [절대 주소](' + PRODUCTION + "/blog/absolute/)",
      "", "[r]: /blog/ref", "",
      "<a href='/blog/single'>따옴표</a> <a href={\"/blog/expr\"}>표현식</a>", "",
      "<div>", "", "**[안쪽](/blog/nested)**", "", "</div>", "",
      "![그림](/blog/image.png)", "",
      "~~~md", "[물결 블록](/blog/no-tilde)", "~~~", "",
      "``[이중 백틱 `](/blog/no-tick)``", "",
      "{/* [주석](/blog/no-comment) */}", "",
      "[목록](/blog) [태그](/blog?tag=x) [바깥](https://example.com/blog/other) [이 글](/blog/from#절)", "",
      "[다음](/blog/after-fence)", "",
      "```md", "[짝 없는 블록](/blog/no-fence)",
    ].join("\n"),
  });
  const { code, output } = build();
  expect(code, output).toBe(0);
  expect([...linksOf("from")].sort()).toEqual([...good].sort());
});

const REAL_CHANGE = "updated: 2026-05-01\nchanges:\n  - date: 2026-05-01\n    note: 비용 표 갱신";

test("올바른 수정 기록은 통과한다", () => {
  write("edited", { front: REAL_CHANGE });
  const { code, output } = build();
  expect(code, output).toBe(0);
});

const BROKEN: [name: string, post: Parameters<typeof write>[1], message: RegExp][] = [
  ["없는 글로 가는 링크", { body: "[가](/blog/nowhere)" }, /content\/blog\/bad\.mdx: \/blog\/nowhere — 없는 글/],
  ["밑줄이 든 잘못된 주소", { body: "[가](/blog/target_x)" }, /\/blog\/target_x — 없는 글/],
  ["대문자가 든 잘못된 주소", { body: "[가](/blog/Target)" }, /\/blog\/Target — 없는 글/],
  ["초안으로 가는 링크", { body: "[가](/blog/draft-post)" }, /content\/blog\/bad\.mdx: \/blog\/draft-post — 아직 초안/],
  ["무엇을 고쳤는지 없는 수정일", { front: "updated: 2026-05-01" }, /bad\.mdx: .*changes/],
  ["note 가 빠진 기록", { front: "updated: 2026-05-01\nchanges:\n  - date: 2026-05-01" }, /note/],
  ["다른 날짜 표기", { front: REAL_CHANGE.replaceAll("2026-05-01", "2026/05/01") }, /YYYY-MM-DD/],
  ["달력에 없는 날", { front: REAL_CHANGE.replaceAll("2026-05-01", "2026-04-31") }, /YYYY-MM-DD/],
  ["오지 않은 수정일", { front: REAL_CHANGE.replaceAll("2026-05-01", "2999-01-01") }, /오늘\(\d{4}-\d{2}-\d{2}\)보다 뒤/],
  ["오지 않은 발행일", { date: "2999-01-01" }, /date\(2999-01-01\)가 오늘/],
  ["이름을 잘못 적은 필드", { front: "update: 2026-05-01" }, /update/],
];
for (const [name, post, message] of BROKEN) {
  test(`${name}에서 빌드가 멈춘다`, () => {
    write("bad", post);
    const { code, output } = build();
    expect(code, output).not.toBe(0);
    expect(output).toMatch(message);
    expect(output).toContain("bad.mdx");
  });
}
