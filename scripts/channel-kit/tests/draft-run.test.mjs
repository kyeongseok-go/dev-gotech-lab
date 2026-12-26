/** 구독 CLI 부르기와 draft.mjs 명령. codex 자리에 가짜 프로그램을 둔다. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, test } from "node:test";
import { ask, NoAnswer, used, UsedUp } from "../draft/model.mjs";

const box = mkdtempSync(path.join(os.tmpdir(), "channel-kit-codex-"));
after(() => rmSync(box, { recursive: true, force: true }));
const DRAFT = path.join(import.meta.dirname, "../draft.mjs");
const SLUG = "skydive-computer-use-explained";
const env = { ...process.env, PATH: `${box}:${path.dirname(process.execPath)}:/usr/bin:/bin` };

/** 부른 모습을 적어 두고 정한 답을 내놓는 가짜 codex */
function codex(body) {
  const file = path.join(box, "codex");
  writeFileSync(file, `#!${process.execPath}
const fs = require("node:fs");
const args = process.argv.slice(2), prompt = fs.readFileSync(0, "utf8");
fs.writeFileSync(${JSON.stringify(path.join(box, "seen.json"))}, JSON.stringify({ args, prompt, cwd: fs.readdirSync("."), env: Object.keys(process.env) }));
const answer = (text) => fs.writeFileSync(args[args.indexOf("-o") + 1], text);
${body}`);
  chmodSync(file, 0o755);
}
const seen = () => JSON.parse(readFileSync(path.join(box, "seen.json"), "utf8"));
beforeEach(() => { process.env.PATH = env.PATH; });

test("빈 폴더에서 도구를 끄고 부르며, 열쇠가 든 환경 변수는 넘기지 않는다", async () => {
  process.env.SOME_API_KEY = "secret";
  codex(`answer('{"a":1}')`);
  assert.deepEqual(await ask("물음", {}), { a: 1 });
  const { args, prompt, cwd, env: passed } = seen();
  assert.equal(prompt, "물음");
  assert.deepEqual(cwd, []);
  assert.ok(!passed.includes("SOME_API_KEY"));
  assert.equal(args[args.indexOf("--sandbox") + 1], "read-only");
  for (const tool of ["shell_tool", "unified_exec", "apps", "browser_use", "computer_use", "hooks"]) assert.equal(args[args.indexOf(tool) - 1], "--disable", tool);
  assert.ok(args.includes('web_search="disabled"') && !args.includes("물음"));
});

test("한도와 그 밖의 실패를 가른다. 글 속의 'rate limit' 은 한도가 아니다", async () => {
  codex(`console.error("You've hit your usage limit. Upgrade or try again at 11:39 PM."); process.exit(1)`);
  await assert.rejects(ask("물음", {}), (e) => e instanceof UsedUp && /11:39 PM/.test(e.message));
  codex(`console.error("stream disconnected\\ntokens used\\n9,429"); process.exit(1)`);
  await assert.rejects(ask("물음", {}), (e) => !(e instanceof UsedUp));
  codex(`console.error("user\\n" + prompt + "\\nstream disconnected"); process.exit(1)`);
  await assert.rejects(ask("429 rate limit 이야기", {}), (e) => e instanceof NoAnswer && !(e instanceof UsedUp));
});

test("쓴 토큰을 모아 센다", async () => {
  codex(`console.error("tokens used\\n9,784"); answer('{"a":1}')`);
  const before = used();
  await ask("물음", {});
  assert.deepEqual([used().calls - before.calls, used().tokens - before.tokens], [1, 9784]);
});

for (const [name, body] of [["빈 답", ""], ["깨진 JSON", `answer('{"a":')`], ["목록", `answer('[1]')`]])
  test(`${name}은 실패로 본다`, async () => { codex(body); await assert.rejects(ask("물음", {}), NoAnswer); });

test("오래 걸리면 끝내고 실패로 본다", async () => {
  codex("setTimeout(() => {}, 60000)");
  await assert.rejects(ask("물음", {}, { limit: 500 }), /안에 끝나지 않았습니다/);
});

test("모델이 실패하면 초안을 남기지 않고 1로 끝난다", () => {
  codex(`answer('{"facts":')`);
  const home = mkdtempSync(path.join(box, "home-"));
  const { status, stderr } = spawnSync(process.execPath, [DRAFT, SLUG, "--home", home], { encoding: "utf8", env });
  assert.equal(status, 1);
  assert.match(stderr, /형식이 아닙니다/);
  assert.ok(!existsSync(path.join(home, "drafts", `${SLUG}.json`)));
});

test("거절하면 까닭을 남기고 2로 끝나며, 같은 글은 다시 묻지 않는다", () => {
  codex(`answer(JSON.stringify({ impossible: "쓸 거리가 없어요" }))`);
  const home = mkdtempSync(path.join(box, "home-"));
  const run = (...more) => spawnSync(process.execPath, [DRAFT, SLUG, "--home", home, ...more], { encoding: "utf8", env });
  mkdirSync(path.join(home, "drafts"));
  const kept = path.join(home, "drafts", `${SLUG}.json`);
  writeFileSync(kept, JSON.stringify({ source: { key: "고치기 전의 글" } }));
  assert.equal(run().status, 2);
  assert.ok(!existsSync(kept), "새로 거절한 글의 옛 초안이 남으면 통과한 것으로 보인다");
  assert.match(JSON.parse(readFileSync(path.join(home, "drafts", `${SLUG}.refused.json`), "utf8")).reason, /쓸 거리가 없어요/);
  rmSync(path.join(box, "seen.json"));
  assert.equal(run().status, 2);
  assert.ok(!existsSync(path.join(box, "seen.json")));
  assert.equal(run("--force").status, 2);
  assert.ok(existsSync(path.join(box, "seen.json")));
});

test("공개하지 않은 글, 없는 글, 저장소 안의 폴더는 모델을 부르지 않고 막는다", () => {
  const run = (...args) => spawnSync(process.execPath, [DRAFT, ...args], { encoding: "utf8", env });
  assert.match(run("projectb-dev-chapter3", "--home", box).stderr, /공개하지 않은/);
  assert.match(run("../../etc", "--home", box).stderr, /찾지 못했습니다/);
  assert.match(run(SLUG, "--home", import.meta.dirname).stderr, /저장소 밖/);
  assert.match(run(SLUG).stderr, /--home/);
});
