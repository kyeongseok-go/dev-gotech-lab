/** 그림이 없는 원본으로 묶음과 확인 화면이 만들어지는지. 크롬과 인터넷(글꼴)이 필요하다. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { assemble, wrapped } from "../draft/assemble.mjs";
import { KINDS } from "../draft/form.mjs";
import { readArticle } from "../draft/material.mjs";
import { writePages } from "../pages.mjs";
import { goodDraft } from "./draft-sample.mjs";

const BUILD = path.join(import.meta.dirname, "../build.mjs");
const SLUG = "logo-debugging-rabbit-hole";
const home = mkdtempSync(path.join(os.tmpdir(), "channel-kit-pages-"));
after(() => rmSync(home, { recursive: true, force: true }));
const material = readArticle(readFileSync(path.join(import.meta.dirname, "../../../content/blog", `${SLUG}.mdx`), "utf8"));

/** 진짜 글에 맞춘 초안. 모든 줄을 글에 있는 짧은 말로 바꾸고 가장 긴 글도 넣어 본다 */
function story() {
  const long = "AI 페어 프로그래밍은 사람이 옳은 방향을 짚어 줄 때 빨라져요";
  const at = [material.lines.findIndex((l) => l.includes("짚어줄 때 빨라지는")) + 1];
  const swap = (v) => (Array.isArray(v) ? v.map(swap) : v && typeof v === "object" ? (Array.isArray(v.from) ? { text: long.slice(0, 24), from: ["f"] } : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)]))) : v);
  const { facts, tags, ...rest } = goodDraft();
  const draft = { ...swap(rest), facts: facts.slice(0, 1).map(() => ({ id: "f", text: `${long}.`, at })), tags: tags.slice(0, 2) };
  const fill = (max) => ({ text: `${long} ${long} ${long}`.slice(0, max), from: ["f"] });
  const cards = draft.scene_cards.map((c, i) => ({ ...c, title: fill(KINDS.cardTitle.max), body: fill(i % 2 ? 45 : KINDS.cardBody.max), note: i % 2 ? null : fill(KINDS.cardNote.max) }));
  const sheets = draft.sheets.map((s) => ({ title: fill(KINDS.sheetTitle.max), rows: [...s.rows, s.rows[0]].map(() => ({ label: fill(KINDS.rowLabel.max), text: fill(KINDS.rowText.max) })) }));
  const sections = draft.naver.sections.map((s) => ({ ...s, figure: { title: fill(KINDS.figureTitle.max), points: [1, 2, 3].map(() => fill(KINDS.figurePoint.max)) } }));
  return assemble({ ...draft, scene_cards: cards, screen_cards: cards, sheets, naver: { ...draft.naver, sections } }, material, { slug: SLUG });
}
const run = (...args) => spawnSync(process.execPath, [BUILD, ...args], { encoding: "utf8" });
const save = (data) => { mkdirSync(path.join(home, "drafts"), { recursive: true }); writeFileSync(path.join(home, "drafts", `${SLUG}.json`), JSON.stringify(data)); };

test("긴 제목은 길이가 비슷한 줄로 나뉘고 글자는 그대로다", () => {
  assert.equal(wrapped("짧은 제목"), "짧은 제목");
  const text = "클릭 한 번에 아홉 단계가 필요해요";
  assert.equal(wrapped(text).replaceAll("\n", " "), text);
  assert.ok(wrapped(text).split("\n").every((l) => l.length <= 13));
});

test("그림이 없어도 두 방향과 모든 채널의 묶음이 만들어진다", () => {
  save(story());
  const { status, stderr } = run(SLUG, "--home", home, "--draft");
  assert.equal(status, 0, stderr);
  const kit = path.join(home, "kit", SLUG);
  for (const [folder, count] of [["instagram/scene", 6], ["instagram/screen", 6], ["threads/images", 2], ["naver", 3]]) assert.equal(readdirSync(path.join(kit, folder)).filter((f) => f.endsWith(".jpg")).length, count, folder);
  const page = readFileSync(path.join(home, "kit/preview", `${SLUG}.html`), "utf8");
  assert.match(page, /자동 초안/);
  assert.doesNotMatch(page, /Freefall|3D 그림 7장/);
});

test("글이 바뀌면 옛 초안으로 만들지 않는다", () => {
  const old = story();
  save({ ...old, source: { ...old.source, key: "다른 글" } });
  assert.match(run(SLUG, "--home", home, "--draft").stderr, /초안을 다시/);
  assert.match(run(SLUG, "--draft", "--home", path.join(home, "none")).stderr, /찾지 못했습니다/);
});

test("확인 화면은 만든 글을 모두 오가고, 거절한 글은 까닭과 함께 보인다", () => {
  const kit = path.join(home, "kit");
  mkdirSync(path.join(kit, "other"), { recursive: true });
  const saved = JSON.parse(readFileSync(path.join(kit, SLUG, "preview.json"), "utf8"));
  writeFileSync(path.join(kit, "other/preview.json"), JSON.stringify({ ...saved, story: { ...saved.story, id: "other", source: { ...saved.story.source, title: "<b>다른 글</b>" } } }));
  writeFileSync(path.join(home, "drafts/bad.refused.json"), JSON.stringify({ slug: "bad", title: "거절된 글", reason: "뜻이 <i>뒤집혔어요" }));
  writePages(home, SLUG);
  for (const name of ["index", SLUG, "other"]) {
    const page = readFileSync(path.join(kit, "preview", `${name}.html`), "utf8");
    assert.ok(page.includes(`href="${SLUG}.html"`) && page.includes('href="other.html"'), name);
    assert.ok(page.includes("&lt;b&gt;다른 글") && page.includes("뜻이 &lt;i&gt;뒤집혔어요") && !page.includes("<b>다른 글"));
  }
  assert.ok(!existsSync(path.join(kit, "preview/bad.html")));
});
