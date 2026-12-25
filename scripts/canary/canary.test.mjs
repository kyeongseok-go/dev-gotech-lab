/** 실행: node --test scripts/canary/. 네트워크 없이 가짜 사이트와 가짜 gh 로 본다 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { expectedTargets, latestCardId, publishedSlugs } from "./expect.mjs";

const HERE = import.meta.dirname;
const [A, B] = ["a".repeat(40), "b".repeat(40)];

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "canary-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  return dir;
}

/** 공개 글 둘, 초안 하나, 카드 둘이 있는 저장소 */
function fakeRepo(t) {
  const root = tempDir(t);
  const posts = { "a.mdx": "slug: first\ndraft: false", "b.mdx": 'slug: "second"', "c.mdx": "slug: hidden\ndraft: true" };
  fs.mkdirSync(path.join(root, "content", "blog"), { recursive: true });
  for (const [name, head] of Object.entries(posts)) fs.writeFileSync(path.join(root, "content", "blog", name), `---\ntitle: x\n${head}\n---\nslug: body\n`);
  fs.mkdirSync(path.join(root, "src", "app", "card-news"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src", "app", "card-news", "page.tsx"),
    "/* TECH-NEWS-PIPELINE-DATA:START */\n  {\n    id: 7,\n  },\n  {\n    id: 12,\n  },\n/* TECH-NEWS-PIPELINE-DATA:END */\nconst other = { id: 99 };\n",
  );
  return root;
}

/** 기대대로 답하는 사이트. override(route, 몇 번째 요청) 가 { status, body } 를 주면 그 답을 쓴다 */
async function fakeSite(t, root, override = () => null) {
  const targets = expectedTargets(root);
  const seen = new Map();
  const load = { now: 0, most: 0 };
  const server = http.createServer((req, res) => {
    const count = (seen.get(req.url) ?? 0) + 1;
    seen.set(req.url, count);
    load.now++;
    load.most = Math.max(load.most, load.now);
    const target = targets.find(({ route }) => route === req.url);
    const canonical = `<link rel="canonical" href="https://site.example${req.url === "/" ? "" : req.url}"/>`;
    const answer = override(req.url, count) ?? (target ? { status: 200, body: `${canonical}${target.contains.join(" ")}` } : { status: 404, body: "" });
    setTimeout(() => {
      load.now--;
      res.writeHead(answer.status).end(answer.body);
    }, 10);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  return { base: `http://127.0.0.1:${server.address().port}`, seen, load };
}

function run(script, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(HERE, script), ...args], { env: { ...process.env, CANARY_GH_PAUSE_MS: "1", ...env } });
    let text = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => (text += chunk));
    child.on("close", (status) => resolve({ status, text }));
  });
}
const check = (site, root, ...more) => run("check.mjs", ["--base", site.base, "--root", root, "--wait", "0", "--attempts", "3", ...more]);

test("공개 글과 가장 새 카드만 기대한다", (t) => {
  const root = fakeRepo(t);
  assert.deepEqual(publishedSlugs(root), ["first", "second"]);
  assert.equal(latestCardId(root), 12);
  const routes = expectedTargets(root).map(({ route }) => route);
  for (const route of ["/", "/blog", "/blog/first", "/card-news", "/card-news/12", "/ai-map", "/graph", "/projects", "/showcase", "/rss.xml", "/sitemap.xml"]) assert.ok(routes.includes(route), route);
  assert.ok(!routes.includes("/blog/hidden"));
});

test("모두 정상이면 0으로 끝나고, 한꺼번에 5개까지만 부른다", async (t) => {
  const root = fakeRepo(t);
  const site = await fakeSite(t, root);
  const done = await check(site, root);
  assert.equal(done.status, 0, done.text);
  assert.ok(site.load.most <= 5, `동시에 ${site.load.most}개`);
  assert.ok([...site.seen.values()].every((count) => count === 1));
});

test("배포 직후 잠깐의 실패와 이전 판은 다시 보고, 실패한 주소만 다시 부른다", async (t) => {
  const root = fakeRepo(t);
  const site = await fakeSite(t, root, (route, count) => {
    if (route === "/blog/second" && count === 1) return { status: 404, body: "" };
    if (route === "/rss.xml" && count < 3) return { status: 200, body: "/blog/first<" };
    return null;
  });
  const done = await check(site, root);
  assert.equal(done.status, 0, done.text);
  assert.deepEqual([site.seen.get("/"), site.seen.get("/blog/second"), site.seen.get("/rss.xml")], [1, 2, 3]);
});

test("없는 주소, 서버 오류, 빈 화면, 다른 화면, 빠진 글을 잡아 파일에 적는다", async (t) => {
  const root = fakeRepo(t);
  const bad = {
    "/blog/first": { status: 503, body: "" },
    "/graph": { status: 200, body: "" },
    "/projects": { status: 200, body: '<link rel="canonical" href="https://site.example/blog"/>' },
    "/sitemap.xml": { status: 200, body: "/blog/first<" },
  };
  const site = await fakeSite(t, root, (route) => bad[route]);
  const report = path.join(tempDir(t), "report.md");
  const done = await check(site, root, "--path", "/no-such-page", "--report", report);
  assert.equal(done.status, 1);
  const lines = fs.readFileSync(report, "utf8").trim().split("\n");
  assert.equal(lines.length, 5);
  for (const text of ["`/blog/first` → HTTP 503", "`/graph` → 내용이 비었거나", "`/projects` → 다른 화면이 나온다(/blog)", "빠진 것 1개: /blog/second<", "`/no-such-page` → HTTP 404"]) assert.ok(lines.some((line) => line.includes(text)), text);
});

test("서버가 답하지 않아도 실패로 잡고, 기준을 못 읽으면 2로 끝난다", async (t) => {
  const root = fakeRepo(t);
  assert.equal((await check({ base: "http://127.0.0.1:1" }, root)).status, 1);
  assert.equal((await check({ base: "http://127.0.0.1:1" }, tempDir(t))).status, 2);
});

/** 가짜 gh: 주소에 든 글자로 답을 고르고, 받은 인자를 적어 둔다 */
function fakeGh(t, answers) {
  const dir = tempDir(t);
  const calls = path.join(dir, "calls.jsonl");
  fs.writeFileSync(calls, "");
  fs.writeFileSync(
    path.join(dir, "gh"),
    `#!${process.execPath}
const args = process.argv.slice(2);
require("fs").appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + "\\n");
const found = ${JSON.stringify(answers)}.find(([key]) => args.slice(0, 4).join(" ").includes(key));
if (!found) { console.error("없는 답: " + args.join(" ")); process.exit(1); }
console.log(JSON.stringify(found[1]));
`,
    { mode: 0o755 },
  );
  const output = path.join(dir, "output");
  const env = { PATH: `${dir}:${process.env.PATH}`, GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: output, RUN_ID: "5", RUN_PATH: ".github/workflows/ci.yml" };
  return { env, output: () => fs.readFileSync(output, "utf8"), calls: () => fs.readFileSync(calls, "utf8").trim().split("\n").map((line) => JSON.parse(line)) };
}
const deployStep = (conclusion) => ["actions/runs/5/jobs", { jobs: [{ steps: [{ name: "체크아웃", conclusion: "success" }, { name: "Cloudflare 빌드 + 배포", conclusion }] }] }];
const CARD_RUN = { RUN_PATH: ".github/workflows/card-news-daily.yml" };
const history = (status) => [
  ["ci.yml/runs", { workflow_runs: [{ head_sha: A }] }],
  ["card-news-daily.yml/runs", { workflow_runs: [{ updated_at: "2026-12-24T06:26:20Z" }] }],
  ["/commits", [{ sha: B }]],
  [`compare/${A}...${B}`, { status }],
];

test("카드가 없어 배포를 건너뛴 날은 확인하지 않는다", async (t) => {
  const gh = fakeGh(t, [deployStep("skipped")]);
  assert.equal((await run("target.mjs", [], { ...gh.env, ...CARD_RUN })).status, 0);
  assert.equal(gh.output(), "deployed=false\n");
});

test("배포 작업이 통째로 건너뛰어진 날도 확인하지 않는다", async (t) => {
  const jobs = [
    { name: "daily", conclusion: "success", steps: [{ name: "커밋", conclusion: "skipped" }] },
    { name: "Cloudflare 배포", conclusion: "skipped", steps: [] },
  ];
  const gh = fakeGh(t, [["actions/runs/5/jobs", { jobs }]]);
  const done = await run("target.mjs", [], { ...gh.env, ...CARD_RUN });
  assert.equal(done.status, 0, done.text);
  assert.equal(gh.output(), "deployed=false\n");
});

test("끝난 배포 가운데 가장 새로운 커밋을 기준으로 삼는다", async (t) => {
  for (const [status, sha] of [["ahead", B], ["behind", A]]) {
    const gh = fakeGh(t, [deployStep("success"), ...history(status)]);
    const done = await run("target.mjs", [], { ...gh.env, ...CARD_RUN });
    assert.equal(done.status, 0, done.text);
    assert.equal(gh.output(), `deployed=true\nsha=${sha}\n`);
  }
});

test("기록을 읽지 못하면 세 번 해 보고 멈춘다", async (t) => {
  const gh = fakeGh(t, []);
  assert.notEqual((await run("target.mjs", [], gh.env)).status, 0);
  assert.equal(gh.calls().length, 3);
});

const TITLE = "배포 뒤 확인 실패: 운영 주소에서 열리지 않는 화면이 있다";
async function reportWith(t, openIssues) {
  const gh = fakeGh(t, [["--method GET repos/o/r/issues", openIssues], ["--method POST", { html_url: "https://github.com/o/r/issues/3" }]]);
  const file = path.join(tempDir(t), "failures.md");
  fs.writeFileSync(file, "- `/blog/$(touch hacked)` → HTTP 404\n");
  const done = await run("report.mjs", [], { ...gh.env, SHA: A, REPORT_FILE: file, GITHUB_RUN_ID: "9" });
  assert.equal(done.status, 0, done.text);
  return gh.calls().filter((args) => args.includes("POST"));
}

test("열린 이슈가 없으면 하나 연다. 실패 내용은 글자 그대로 들어간다", async (t) => {
  const posts = await reportWith(t, [{ number: 1, title: "다른 이슈" }, { number: 2, title: TITLE, pull_request: {} }]);
  assert.equal(posts.length, 1);
  assert.equal(posts[0][3], "repos/o/r/issues");
  assert.ok(posts[0].includes(`title=${TITLE}`));
  assert.ok(posts[0].some((arg) => arg.startsWith("body=") && arg.includes("$(touch hacked)") && arg.includes(A)));
  assert.ok(!fs.existsSync("hacked"));
});

test("이미 열린 이슈가 있으면 댓글만 단다", async (t) => {
  const posts = await reportWith(t, [{ number: 3, title: TITLE }]);
  assert.deepEqual(posts.map((args) => args[3]), ["repos/o/r/issues/3/comments"]);
});
