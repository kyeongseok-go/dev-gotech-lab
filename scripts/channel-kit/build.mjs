#!/usr/bin/env node
/**
 * 원본 JSON 하나로 채널마다 다른 결과물을 만든다. 게시는 하지 않는다.
 *
 *   node scripts/channel-kit/build.mjs <글 slug> --home <결과를 둘 폴더>
 *   node scripts/channel-kit/build.mjs <글 slug> --home <폴더> --draft   draft.mjs 가 남긴 <폴더>/drafts/<slug>.json 으로 만든다
 *   node scripts/channel-kit/build.mjs <글 slug> --check        글과 근거만 검사(그림을 만들지 않음)
 *
 * <home>/assets/<이름>/ 에서 그림을 읽고 <home>/kit/<이름>/ 에 쓴다. 규격을 어기면 결과를 바꾸지 않고 1 로 끝난다.
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { SITE_URL } from "../../src/lib/constants.ts";
import { readArticle } from "./draft/material.mjs";
import { evidenceCard } from "./draw/evidence.mjs";
import { naverFigure, NAVER_SIZE } from "./draw/naver.mjs";
import { plainFigure, plainScene, plainScreen, plainSheet } from "./draw/plain.mjs";
import { sceneCard } from "./draw/scene.mjs";
import { screenCard } from "./draw/screen.mjs";
import { compareSheet, mythSheet } from "./draw/threads.mjs";
import { claimsOf, EVIDENCE } from "./evidence.mjs";
import { naverHtml, naverText } from "./naver-post.mjs";
import { writePages } from "./pages.mjs";
import { instagramProblems, naverProblems, threadsProblems, youtubeProblems } from "./rules.mjs";
import { CHANNEL_NAMES, channelsOf, KitError, linesOf, prose, sourcesOf, storyProblems } from "./story.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const TALL = { width: 1080, height: 1350 };
/** 목록이 정사각으로 잘려도 첫 장의 글은 남아야 한다. 증거 카드는 모든 장이 그래야 한다 */
const SQUARE_CUT = (TALL.height - TALL.width) / 2;
/** 그림이나 장면이 정해지지 않은 카드는 글자만으로 그린다 */
const DRAW = {
  scene: (card, place) => (card.image ? sceneCard : plainScene)(card, place),
  screen: (card, place) => (card.scene ? screenCard : plainScreen)(card, place),
  [EVIDENCE]: evidenceCard,
};
const sheetsOf = ({ sheets, compare, myths }) => (sheets ? sheets.map((s) => [s, plainSheet]) : [[compare, compareSheet], [myths, mythSheet]]);

const hashtags = (tags) => tags.map((t) => `#${t}`).join(" ");
const number = (i) => `${String(i + 1).padStart(2, "0")}.jpg`;
/** 색을 못 보는 사람에게 글꼴 카드에서 물든 낱말을 말로 알려 준다 */
const marksOf = ({ evidence, letters }) => (evidence?.kind === "font" || letters ? [`물든 낱말: ${(letters ? [letters] : evidence.rows).flatMap((row) => row.marks).join(", ") || "없음"}`] : []);
const altOf = (card) => [...linesOf(card).map((l) => l.text.replace(/\n/g, " ")), ...(card.evidence?.show ?? []).filter(Boolean), ...marksOf(card)].join(" ");
const FOLDERS = { instagram: (sets) => sets.map((s) => `instagram/${s.id}`), threads: () => ["threads/link", "threads/images"], naver: () => ["naver"], youtube: () => ["youtube"] };

function load(slug, drafts = "") {
  const file = path.join(drafts || path.join(import.meta.dirname, "stories"), `${slug}.json`);
  const post = path.join(ROOT, "content/blog", `${slug}.mdx`);
  if (!/^[a-z0-9-]+$/.test(slug ?? "") || !existsSync(file) || !existsSync(post)) throw new KitError([`글이나 원본 JSON 을 찾지 못했습니다: ${slug}`]);
  const story = JSON.parse(readFileSync(file, "utf8"));
  const article = readFileSync(post, "utf8");
  const problems = [...storyProblems(story, article), ...(channelsOf(story).length ? [] : ["채널이 하나도 없습니다"]), ...(/^draft: true$/m.test(article) ? ["아직 공개하지 않은 글입니다"] : []), ...(story.source.slug === slug ? [] : ["source.slug 가 글 주소와 다릅니다"]), ...(drafts && story.source.key !== readArticle(article).key ? ["초안을 만든 뒤 글이 바뀌었습니다. draft.mjs 로 초안을 다시 만드세요"] : [])];
  if (problems.length) throw new KitError(problems);
  return { story, article, postCover: path.join(ROOT, "public/images/covers", `${slug}.webp`), url: `${SITE_URL}/blog/${slug}` };
}

/** 채널마다 나갈 글. 원본에 없는 채널은 빈 채로 둔다 */
function textsOf({ story, url }) {
  const { instagram = [], threads, naver, youtube } = story;
  return {
    instagram: instagram.map((set) => ({ id: set.id, name: set.name, caption: `${prose(set.caption)}\n\n${hashtags(set.tags)}`, is_ai_generated: set.has_ai_image, alt_text: set.cards.map(altOf) })),
    threads: threads ? [
      { id: "link", text: prose(threads.link.text), link_attachment: url },
      { id: "images", text: `${prose(threads.images.text)}\n\n${url}`, alt_text: sheetsOf(threads.images).map(([sheet]) => altOf(sheet)) },
    ] : [],
    naver: naver && { title: naver.title.text, tags: naver.tags, text: naverText(naver, url), url },
    youtube: youtube && { title: youtube.title.text, description: prose(youtube.description), tags: youtube.tags, privacy: "private" },
  };
}

function jobsOf({ story, postCover }, out, assets) {
  const { instagram = [], threads, naver } = story;
  return [
    ...instagram.flatMap((set) => set.cards.map((card, index) => ({ ...TALL, name: `인스타그램 ${set.id} ${index + 1}`, file: path.join(out, "instagram", set.id, number(index)), html: DRAW[set.id](card, { index, assets, count: set.cards.length, colors: set.colors, look: set.look, postCover }), safe: index === 0 || set.id === EVIDENCE ? SQUARE_CUT : undefined }))),
    ...(threads ? sheetsOf(threads.images) : []).map(([sheet, draw]) => draw(sheet)).map((html, i) => ({ ...TALL, name: `쓰레드 ${i + 1}`, file: path.join(out, "threads/images", number(i)), html })),
    ...(naver?.sections ?? []).map(({ figure: id }, i) => ({ ...NAVER_SIZE, name: `네이버 ${i + 1}`, file: path.join(out, "naver", number(i)), html: naver.figures[id].points ? plainFigure(naver.figures[id]) : naverFigure(id, naver.figures[id]) })),
  ];
}

const inFolder = (jobs, folder) => jobs.filter((j) => path.dirname(j.file).endsWith(folder)).map((j) => ({ name: path.basename(j.file), bytes: readFileSync(j.file) }));

function ruleProblems(texts, jobs, article) {
  return [
    ...texts.instagram.flatMap((t) => instagramProblems({ ...t, images: inFolder(jobs, `instagram/${t.id}`) })),
    ...texts.threads.flatMap((t) => threadsProblems({ ...t, link: t.link_attachment, images: inFolder(jobs, `threads/${t.id}`) })),
    ...(texts.naver ? naverProblems({ ...texts.naver, images: inFolder(jobs, "/naver") }, article) : []),
    ...(texts.youtube ? youtubeProblems(texts.youtube) : []),
  ];
}

function writeTexts(out, { story, url }, texts) {
  const json = (file, data) => writeFileSync(path.join(out, file), `${JSON.stringify(data, null, 2)}\n`);
  for (const { id, caption, is_ai_generated, alt_text } of texts.instagram) {
    writeFileSync(path.join(out, "instagram", id, "caption.txt"), `${caption}\n`);
    json(`instagram/${id}/post.json`, { media_type: "CAROUSEL", caption, is_ai_generated, children: alt_text.map((alt, i) => ({ file: number(i), alt_text: alt })) });
  }
  for (const { id, text, link_attachment, alt_text = [] } of texts.threads) {
    writeFileSync(path.join(out, "threads", id, "text.txt"), `${text}\n`);
    json(`threads/${id}/post.json`, link_attachment ? { media_type: "TEXT", text, link_attachment } : { media_type: "CAROUSEL", text, children: alt_text.map((alt, i) => ({ file: number(i), alt_text: alt })) });
  }
  if (texts.naver) writeFileSync(path.join(out, "naver/post.html"), naverHtml(story.naver, url));
  if (texts.youtube) json("youtube/video.json", texts.youtube);
  json("sources.json", sourcesOf(story, url));
}

async function build(slug, home, isDraft) {
  const { shoot } = await import("./shoot.mjs"); // --check 는 브라우저 없이도 돈다
  const loaded = load(slug, isDraft ? path.join(home, "drafts") : "");
  const { id } = loaded.story;
  if (!/^[a-z0-9-]+$/.test(id) || id === "preview") throw new KitError([`결과 폴더 이름으로 쓸 수 없습니다: ${id}`]);
  if (!path.relative(ROOT, home).startsWith("..")) throw new KitError(["결과는 공개 저장소 밖에 둡니다"]);
  const kit = path.join(home, "kit");
  const draft = path.join(kit, `.${id}-만드는중`);
  const assets = path.join(home, "assets", id);
  const cards = (loaded.story.instagram ?? []).flatMap((s) => s.cards);
  const missing = [...cards.flatMap((c) => [c.image, c.character?.image]).filter(Boolean).map((name) => path.join(assets, `${name}.png`)), ...(cards.some((c) => c.post_cover) ? [loaded.postCover] : [])].filter((file) => !existsSync(file));
  if (missing.length) throw new KitError(missing.map((file) => `그림이 없습니다: ${file}`));
  const channels = channelsOf(loaded.story);
  rmSync(draft, { recursive: true, force: true });
  try {
    for (const folder of channels.flatMap((name) => FOLDERS[name](loaded.story[name]))) mkdirSync(path.join(draft, folder), { recursive: true });
    const jobs = jobsOf(loaded, draft, assets);
    const texts = textsOf(loaded);
    const problems = [...(await shoot(jobs)), ...ruleProblems(texts, jobs, loaded.article)];
    if (problems.length) {
      if (process.env.CHANNEL_KIT_KEEP) cpSync(draft, process.env.CHANNEL_KIT_KEEP, { recursive: true });
      throw new KitError(problems);
    }
    writeTexts(draft, loaded, texts);
    writeFileSync(path.join(draft, "preview.json"), JSON.stringify({ story: loaded.story, url: loaded.url, texts }));
    const out = path.join(kit, id);
    rmSync(out, { recursive: true, force: true });
    renameSync(draft, out);
    mkdirSync(path.join(kit, "preview"), { recursive: true });
    copyFileSync(path.join(ROOT, "public/images/og", `${slug}.jpg`), path.join(kit, "preview", `${id}-og.jpg`));
    writePages(home, id);
    const skipped = Object.keys(CHANNEL_NAMES).filter((name) => !channels.includes(name)).map((name) => CHANNEL_NAMES[name]);
    return `${jobs.length}장과 글 ${[...texts.instagram, ...texts.threads, texts.naver, texts.youtube].filter(Boolean).length}벌을 만들었습니다: ${out}${skipped.length ? `\n건너뛴 채널: ${skipped.join(", ")}` : ""}`;
  } finally {
    rmSync(draft, { recursive: true, force: true });
  }
}

/** 문장의 근거만 빠르게 본다. 글자 수와 그림 규격은 build 가 본다 */
function check(slug) {
  const loaded = load(slug);
  const claims = claimsOf(loaded.story);
  return [`문장 ${sourcesOf(loaded.story, loaded.url).lines.length}개의 근거를 확인했습니다`, ...(claims.length ? ["카드의 주장만 읽기:", ...claims] : [])].join("\n");
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { home: { type: "string" }, check: { type: "boolean" }, draft: { type: "boolean" } } });
try {
  if (!values.check && !values.home) throw new KitError(["--home 으로 결과를 둘 폴더를 알려 주세요"]);
  console.log(values.check ? check(positionals[0]) : await build(positionals[0], path.resolve(values.home), values.draft));
} catch (error) {
  if (!(error instanceof KitError)) throw error;
  console.error(`멈췄습니다. 고칠 것 ${error.problems.length}가지:\n${error.message}`);
  process.exitCode = 1;
}
