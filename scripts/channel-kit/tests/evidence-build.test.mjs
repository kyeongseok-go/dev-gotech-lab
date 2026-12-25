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
const SLUG = "apple-first-certificate-explained";
const home = mkdtempSync(path.join(os.tmpdir(), "channel-kit-evidence-"));
after(() => rmSync(home, { recursive: true, force: true }));
const read = (file) => readFileSync(file, "utf8");
const run = (...args) => spawnSync(process.execPath, [path.join(HERE, "../build.mjs"), ...args], { encoding: "utf8" });
const storyOf = (slug) => JSON.parse(read(path.join(HERE, "../stories", `${slug}.json`)));
const saved = storyOf(SLUG);

/** 보관한 원본을 조금 바꿔 초안 자리에서 만들어 본다 */
function buildWith(change, slug = SLUG) {
  const story = storyOf(slug);
  const { key } = readArticle(read(path.join(HERE, "../../../content/blog", `${slug}.mdx`)));
  mkdirSync(path.join(home, "drafts"), { recursive: true });
  writeFileSync(path.join(home, "drafts", `${slug}.json`), JSON.stringify(change({ ...story, source: { ...story.source, key } })));
  return run(slug, "--home", home, "--draft");
}
const withCard = (story, index, change) => ({ ...story, instagram: story.instagram.map((set) => ({ ...set, cards: set.cards.map((card, i) => (i === index ? change(card) : card)) })) });

test("인스타그램만 있는 원본은 나머지 채널을 건너뛰고 1080x1350 카드를 만든다", () => {
  const { status, stdout, stderr } = run(SLUG, "--home", home);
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
  assert.deepEqual(JSON.parse(read(path.join(kit, "sources.json"))).outputs, saved.outputs);
  const page = read(path.join(home, "kit/preview", `${saved.id}.html`));
  assert.ok(page.includes('id="instagram"') && !/id="(threads|naver|youtube)"|href="#(threads|naver|youtube)"|Freefall/.test(page));
});

test("막대와 설정 카드도 모든 장의 글이 정사각 안에 남는다", () => {
  // 새로 만든 표지 그림은 저장소에 없어서 글의 대표 그림으로 바꿔 그린다
  const { status, stdout, stderr } = buildWith((s) => withCard(s, 0, (card) => ({ ...card, image: undefined, post_cover: true })), "uv-content-addressed-cache-explained");
  assert.equal(status, 0, stderr);
  assert.match(stdout, /^7장과 글 1벌/);
});

test("저장된 출력에 없는 줄이면 전에 만든 결과를 두고 멈춘다", () => {
  const kept = path.join(home, "kit", saved.id, "old.txt");
  mkdirSync(path.dirname(kept), { recursive: true });
  writeFileSync(kept, "전에 만든 것");
  const { status, stderr } = buildWith((s) => withCard(s, 1, (c) => ({ ...c, evidence: { ...c.evidence, show: [...c.evidence.show.slice(0, -1), "  꾸민 줄"] } })));
  assert.equal(status, 1);
  assert.match(stderr, /출력에 없는 줄입니다: {3}꾸민 줄/);
  assert.ok(existsSync(kept));
});

test("안쪽 장도 정사각으로 잘려 글이 없어지면 멈춘다", () => {
  const long = "못 읽은 첫 인증서를 조용히 버렸더니 뒤에 있던 남의 진짜 인증서가 첫 장이 됐어요. ".repeat(9);
  const { status, stderr } = buildWith((s) => withCard(s, 2, (c) => ({ ...c, body: { ...c.body, text: long } })));
  assert.equal(status, 1);
  assert.match(stderr, /인스타그램 evidence 3: 글이 가장자리에 걸립니다/);
});

test("채널이 하나도 없으면 멈춘다", () => {
  for (const change of [(s) => ({ ...s, instagram: undefined }), (s) => ({ ...s, instagram: [] })]) {
    const { status, stderr } = buildWith(change);
    assert.equal(status, 1);
    assert.match(stderr, /채널이 하나도 없습니다/);
  }
});
