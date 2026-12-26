#!/usr/bin/env node
/**
 * 블로그 글 하나로 채널 묶음의 원본 JSON 초안을 만들고, 기계 대조와 검토를 통과한 것만 남긴다. 게시는 하지 않는다.
 *
 *   node scripts/channel-kit/draft.mjs <글 slug> --home <결과를 둘 폴더> [--force]
 *
 * 통과하면 <home>/drafts/<slug>.json 을 남기고 0, 거절하면 <slug>.refused.json 에 까닭을 남기고 2, 모델이 답하지 못하면 1 로 끝난다.
 * 글이 그대로면 앞선 결과를 다시 쓰고 모델을 부르지 않는다. --force 는 처음부터 다시 만든다.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { assemble } from "./draft/assemble.mjs";
import { compose, Refused } from "./draft/compose.mjs";
import { readArticle } from "./draft/material.mjs";
import { ask, MODEL, NoAnswer, used } from "./draft/model.mjs";
import { KitError, storyProblems } from "./story.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const EXIT = { failed: 1, refused: 2 };

const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null);
/** 쓰다가 멈춰도 반쯤 적힌 파일이 남지 않게 한다 */
function writeJson(file, data) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, `${JSON.stringify(data, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

function load(slug, home) {
  if (!home) throw new KitError(["--home 으로 결과를 둘 폴더를 알려 주세요"]);
  if (!path.relative(ROOT, home).startsWith("..")) throw new KitError(["결과는 공개 저장소 밖에 둡니다"]);
  const file = path.join(ROOT, "content/blog", `${slug}.mdx`);
  if (!/^[a-z0-9-]+$/.test(slug ?? "") || !existsSync(file)) throw new KitError([`글을 찾지 못했습니다: ${slug}`]);
  const mdx = readFileSync(file, "utf8");
  const material = { ...readArticle(mdx), slug };
  if (material.isDraft) throw new KitError([`아직 공개하지 않은 글입니다: ${slug}`]);
  return { mdx, material };
}

const summary = ({ lines, fixed, dropped, seconds, calls, tokens }) => `문장 ${lines}개, 걸려서 고친 줄 ${new Set(fixed.map((p) => p.path)).size}개, 뺀 줄 ${new Set(dropped.map((p) => p.path)).size}개, ${seconds}초, 모델 ${calls}번 ${tokens.toLocaleString("ko")}토큰`;

async function main(slug, home, isForced) {
  const { mdx, material } = load(slug, home && path.resolve(home));
  const [kept, refused] = ["", ".refused"].map((name) => path.join(home, "drafts", `${slug}${name}.json`));
  const [before, last] = [kept, refused].map(readJson);
  if (!isForced && before?.source.key === material.key) return `이미 만든 초안이 있습니다: ${kept}`;
  if (!isForced && last?.key === material.key) throw new Refused(`이 글은 이미 거절했습니다(다시 하려면 --force). ${last.reason}`);
  const begun = Date.now();
  const seconds = () => Math.round((Date.now() - begun) / 1000);
  try {
    const { draft, log } = await compose(material, ask);
    const checks = { ...log, seconds: seconds(), ...used(), model: MODEL, made_at: new Date().toISOString() };
    const story = assemble(draft, material, { slug, checks });
    const problems = storyProblems(story, mdx);
    if (problems.length) throw new Refused(`완성한 원본이 채널 묶음의 검사에 걸렸습니다:\n${problems.join("\n")}`, log);
    writeJson(kept, story);
    rmSync(refused, { force: true });
    return `초안을 만들었습니다(${summary(checks)}): ${kept}`;
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    rmSync(kept, { force: true }); // 거절한 글의 옛 초안을 통과한 것으로 보이게 두지 않는다
    writeJson(refused, { slug, title: material.title, key: material.key, reason: error.message, ...error.log, seconds: seconds(), ...used(), refused_at: new Date().toISOString() });
    throw error;
  }
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { home: { type: "string" }, force: { type: "boolean" } } });
try {
  console.log(await main(positionals[0], values.home, values.force));
} catch (error) {
  if (![KitError, Refused, NoAnswer].some((kind) => error instanceof kind)) throw error;
  console.error(`${error instanceof Refused ? "거절했습니다" : "멈췄습니다"}. ${error.message}`);
  process.exitCode = error instanceof Refused ? EXIT.refused : EXIT.failed;
}
