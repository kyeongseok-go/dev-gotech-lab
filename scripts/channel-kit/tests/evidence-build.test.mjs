/** 증거 카드를 진짜로 그려 크기와 장수, 정사각으로 잘린 모습을 본다. 없는 채널을 건너뛰는지도 본다. 크롬과 인터넷(글꼴)이 필요하다. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { readArticle } from "../draft/material.mjs";
import { jpegSize } from "../rules.mjs";

const HERE = import.meta.dirname;
const SLUG = "uv-content-addressed-cache-explained";
const FONT = "font-that-reads-sentences-explained";
const home = mkdtempSync(path.join(os.tmpdir(), "channel-kit-evidence-"));
after(() => rmSync(home, { recursive: true, force: true }));
const read = (file) => readFileSync(file, "utf8");
const run = (...args) => spawnSync(process.execPath, [path.join(HERE, "../build.mjs"), ...args], { encoding: "utf8" });
const storyOf = (slug) => JSON.parse(read(path.join(HERE, "../stories", `${slug}.json`)));
const saved = storyOf(SLUG);

/** 보관한 원본을 조금 바꿔 초안 자리에서 만들어 본다 */
const LONG = Array.from({ length: 14 }, (_, i) => `uv 0.14.0 ${i}`);
function buildWith(change, slug = SLUG) {
  const story = storyOf(slug);
  const { key } = readArticle(read(path.join(HERE, "../../../content/blog", `${slug}.mdx`)));
  mkdirSync(path.join(home, "drafts"), { recursive: true });
  writeFileSync(path.join(home, "drafts", `${slug}.json`), JSON.stringify(change({ ...story, outputs: { ...story.outputs, long: { lines: ["$ show", ...LONG] } }, source: { ...story.source, key } })));
  return run(slug, "--home", home, "--draft");
}
/** 새로 만든 그림은 저장소에 없다. 표지는 글의 대표 그림으로 바꾸고 캐릭터는 뺀다 */
const without = (card, ...names) => Object.fromEntries(Object.entries(card).filter(([name]) => !names.includes(name)));
const plain = (story) => ({ ...story, instagram: story.instagram.map((set) => ({ ...set, cards: set.cards.map((card) => ({ ...without(card, "image", "letters", "character"), ...(card.image ? { post_cover: true } : {}) })) })) });
const withCard = (story, index, change) => ({ ...story, instagram: story.instagram.map((set) => ({ ...set, cards: set.cards.map((card, i) => (i === index ? change(card) : card)) })) });

test("인스타그램만 있는 원본은 나머지 채널을 건너뛰고 1080x1350 카드를 만든다", () => {
  const { status, stdout, stderr } = buildWith(plain);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /건너뛴 채널: 쓰레드, 네이버, 유튜브/);
  const kit = path.join(home, "kit", saved.id);
  assert.deepEqual(readdirSync(kit).sort(), ["instagram", "preview.json", "sources.json"]);
  const folder = path.join(kit, "instagram/evidence");
  const images = readdirSync(folder).filter((f) => f.endsWith(".jpg"));
  assert.equal(images.length, saved.instagram[0].cards.length);
  assert.ok(images.length >= 6 && images.length <= 8);
  for (const file of images) assert.deepEqual(jpegSize(readFileSync(path.join(folder, file))), { width: 1080, height: 1350 }, file);
  const { children } = JSON.parse(read(path.join(folder, "post.json")));
  for (const [i, card] of saved.instagram[0].cards.entries()) for (const shown of card.evidence?.show ?? []) assert.ok(children[i].alt_text.includes(shown.trim()), shown);
  assert.deepEqual(JSON.parse(read(path.join(kit, "sources.json"))).outputs.run, saved.outputs.run);
  const page = read(path.join(home, "kit/preview", `${saved.id}.html`));
  assert.ok(page.includes('id="instagram"') && !/id="(threads|naver|youtube)"|href="#(threads|naver|youtube)"|Freefall/.test(page));
});

test("글꼴 카드도 주장과 증거가 정사각 안에 남는다", () => {
  const { status, stdout, stderr } = buildWith(plain, FONT);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^7장과 글 1벌/);
});

test("--check 는 카드의 주장만 차례로 보여 준다", () => {
  const { status, stdout } = run(SLUG, "--check");
  assert.equal(status, 0);
  for (const { title } of saved.instagram[0].cards) assert.ok(stdout.includes(title.text.replace("\n", " ")), title.text);
});

test("저장된 출력에 없는 줄이면 전에 만든 결과를 두고 멈춘다", () => {
  const kept = path.join(home, "kit", saved.id, "old.txt");
  mkdirSync(path.dirname(kept), { recursive: true });
  writeFileSync(kept, "전에 만든 것");
  const { status, stderr } = buildWith((s) => withCard(plain(s), 2, (c) => ({ ...c, evidence: { ...c.evidence, show: [...c.evidence.show.slice(0, -1), "  꾸민 줄"] } })));
  assert.equal(status, 1);
  assert.match(stderr, /출력에 없는 줄입니다: {3}꾸민 줄/);
  assert.ok(existsSync(kept));
});

test("증거가 길어 주장을 덮거나 정사각 밖으로 나가면 멈춘다", () => {
  const { status, stderr } = buildWith((s) => withCard(plain(s), 5, (c) => ({ ...c, evidence: { ...c.evidence, output: "long", show: ["$ show", ...LONG], hot: "$ show" } })) );
  assert.equal(status, 1);
  assert.match(stderr, /인스타그램 evidence 6: 증거가 자리를 넘칩니다/);
});

test("채널이 하나도 없으면 멈춘다", () => {
  for (const change of [(s) => ({ ...s, instagram: undefined }), (s) => ({ ...s, instagram: [] })]) {
    const { status, stderr } = buildWith(change);
    assert.equal(status, 1);
    assert.match(stderr, /채널이 하나도 없습니다/);
  }
});
