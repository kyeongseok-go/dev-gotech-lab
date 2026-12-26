/** 명령을 진짜로 불러, 만들면 안 될 때 결과를 건드리지 않고 멈추는지 본다. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

const SLUG = "skydive-computer-use-explained";
const BUILD = path.join(import.meta.dirname, "../build.mjs");
const run = (...args) => spawnSync(process.execPath, [BUILD, ...args], { encoding: "utf8" });
const home = mkdtempSync(path.join(os.tmpdir(), "channel-kit-home-"));
after(() => rmSync(home, { recursive: true, force: true }));

test("--check 는 그림 없이 근거만 확인한다", () => {
  const { status, stdout } = run(SLUG, "--check");
  assert.equal(status, 0);
  assert.match(stdout, /근거를 확인했습니다/);
});

test("없는 글, 빠진 --home, 저장소 안의 결과 폴더는 막는다", () => {
  assert.match(run("../../etc", "--check").stderr, /찾지 못했습니다/);
  assert.match(run(SLUG).stderr, /--home/);
  assert.match(run(SLUG, "--home", path.join(import.meta.dirname, "x")).stderr, /저장소 밖/);
});

test("그림이 빠지면 멈추고 전에 만든 결과는 그대로 둔다", () => {
  const old = path.join(home, "kit/skydive/old.txt");
  mkdirSync(path.dirname(old), { recursive: true });
  writeFileSync(old, "전에 만든 것");
  const { status, stderr } = run(SLUG, "--home", home);
  assert.equal(status, 1);
  assert.match(stderr, /그림이 없습니다: .*a2\.png/);
  assert.equal(readFileSync(old, "utf8"), "전에 만든 것");
  assert.ok(!existsSync(path.join(home, "kit/preview")));
});
