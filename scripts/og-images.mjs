#!/usr/bin/env node
/**
 * 공개 글마다 대표 이미지(og:image)를 만든다. 자기 그림이 없는 페이지가 쓰는 사이트 공용 그림 한 장도 만든다.
 *
 *   pnpm og            바뀐 글만 다시 만든다(크롬 필요: pnpm exec playwright install chromium)
 *   pnpm og --all      그림(og-template.mjs)을 고친 뒤 전부 다시 만든다
 *   node scripts/og-images.mjs --check   빠지거나 낡은 그림이 있으면 실패한다(pnpm content 에서 실행)
 *
 * 실행 중에 만들지 않는 이유: Worker 에 한글 글꼴과 그림 엔진을 실으면 용량과 CPU 한도에 걸린다.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public/images/og");
const MANIFEST = path.join(ROOT, "content/og-images.json");
/** 번역본 그림의 기록. 한국어 기록과 나눠 둔다(일본어 제목이 한글 글꼴 조각에 섞이지 않게 content/i18n 아래에 둔다) */
const I18N_MANIFEST = path.join(ROOT, "content/i18n/og-images.json");
const LOCALES = ["en", "ja"];
const MAX_TITLE_HEIGHT = 330;
const FONT_SIZES = [112, 98, 84, 78, 72, 66, 60, 54, 48];

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
/** 한국어 그림은 og/<slug>.jpg, 번역본 그림은 og/<lang>/<slug>.jpg */
const fileOf = ({ slug, lang }) => path.join(OUT, lang ? `${lang}/${slug}.jpg` : `${slug}.jpg`);
/** 기록 파일 안의 이름. 번역본은 "en/slug" */
const nameOf = ({ slug, lang }) => (lang ? `${lang}/${slug}` : slug);
/** 사이트 공용 그림. src/lib/page-metadata.ts 가 이 이름으로 부른다 */
const SITE_CARD = {
  slug: "gotechy",
  label: "한국어 기술 블로그",
  title: "새 기술을\n쉽게 풀고\n직접 만져 보는\n블로그",
  covers: ["nomodem-esp32-lte-explained", "opus-5-6-3d-builds-explained", "do-agent-skills-help-explained"].map((name) => ({ cover: { src: `/images/covers/${name}.webp`, kind: "generated" } })),
};
const coverBytes = ({ cover }) => readFileSync(path.join(ROOT, "public", cover.src));
const coverDataUrl = (post) => `data:image/webp;base64,${coverBytes(post).toString("base64")}`;
/** 대표 그림에서 공유 이미지에 들어가는 것: 출처 표시와 파일 내용 */
const coverKey = (post) => [post.cover.source?.name ?? post.cover.kind, createHash("sha256").update(coverBytes(post)).digest("hex").slice(0, 12)];
/** 그림에 들어가는 값. 달라지면 다시 만든다 */
const postKey = (post) => [post.title, post.date.slice(0, 10), post.category ?? "", ...(post.cover ? coverKey(post) : [])].join(" | ");
const siteKey = ({ title, label, covers }) => [title, label, ...covers.flatMap(coverKey)].join(" | ");
/** 번역본은 언어별 고정 문구(words)가 바뀌어도 다시 만든다 */
const keyOf = (target) => [target.covers ? siteKey(target) : postKey(target), ...(target.words ? [createHash("sha256").update(JSON.stringify(target.words)).digest("hex").slice(0, 8)] : [])].join(" | ");
const withCoverUrl = (post) => (post.cover ? { ...post, coverUrl: coverDataUrl(post) } : post);

const posts = readJson(path.join(ROOT, ".velite/blogs.json")).filter((p) => !p.draft);
if (posts.some((p) => p.slug === SITE_CARD.slug)) throw new Error(`글 주소 ${SITE_CARD.slug} 은 사이트 공용 그림이 쓰는 이름입니다`);
const targets = [...posts, SITE_CARD];
const made = existsSync(MANIFEST) ? readJson(MANIFEST) : {};

/**
 * 번역본 그림. 제목과 문구만 그 언어이고 날짜·분류·대표 그림은 한국어 원문의 것이다.
 * 번역된 글이 있는 언어만 사이트 공용 그림을 만든다
 */
const WORDS = readJson(path.join(ROOT, "content/i18n/og-words.json"));
const collectionOf = (lang) => `.velite/blogs${lang[0].toUpperCase()}${lang.slice(1)}.json`;
function localeTargets(lang) {
  const words = WORDS[lang];
  const translated = readJson(path.join(ROOT, collectionOf(lang))).filter((doc) => !doc.draft);
  const cards = translated.flatMap((doc) => {
    const source = posts.find((post) => post.slug === doc.slug);
    if (!source) return [];
    const cover = source.cover?.source && doc.coverSource ? { ...source.cover, source: { ...source.cover.source, ...doc.coverSource } } : source.cover;
    return [{ ...source, cover, title: doc.title, lang, words }];
  });
  return cards.length > 0 ? [...cards, { ...SITE_CARD, ...words.site, lang, words }] : [];
}
const i18nTargets = LOCALES.flatMap(localeTargets);
const i18nMade = existsSync(I18N_MANIFEST) ? readJson(I18N_MANIFEST) : {};
const madeOf = (target) => (target.lang ? i18nMade : made)[nameOf(target)];
const isStale = (post) => madeOf(post) !== keyOf(post) || !existsSync(fileOf(post));

/** 그림에 쓸 글꼴이 실제로 있는지. 일본어는 기기 글꼴이라 글자 너비를 재서 확인한다 */
async function assertFont(page, lang) {
  if (lang === "ja") {
    const hasJapanese = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d");
      const width = (family) => {
        ctx.font = `800 80px ${family}`;
        return ctx.measureText("あ漢字カナ").width;
      };
      return ["Hiragino Sans", "Noto Sans JP", "Yu Gothic"].some((name) => width(`"${name}", monospace`) !== width("monospace"));
    });
    if (!hasJapanese) throw new Error("일본어 글꼴(Hiragino Sans, Noto Sans JP, Yu Gothic)이 이 기기에 없습니다. 일본어 그림은 글꼴이 있는 기기에서 만드세요.");
    return;
  }
  const hasFont = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.family.includes("Pretendard") && f.status === "loaded");
  });
  if (!hasFont) throw new Error("글꼴(Pretendard)을 받지 못했습니다. 인터넷 연결을 확인하고 다시 실행하세요.");
}

async function render(stale) {
  const { chromium } = await import("@playwright/test");
  const { ogHtml, siteHtml } = await import("./og-template.mjs");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 675 } });
    for (const post of stale) {
      const html = post.covers ? siteHtml({ ...post, coverUrls: post.covers.map(coverDataUrl) }) : ogHtml(withCoverUrl(post));
      await page.setContent(html, { waitUntil: "networkidle" });
      await assertFont(page, post.lang);
      const size = await page.evaluate(([sizes, max]) => {
        const h1 = document.querySelector("h1");
        return sizes.find((px) => {
          h1.style.fontSize = `${px}px`;
          return h1.offsetHeight <= max && h1.scrollWidth <= h1.clientWidth;
        });
      }, [FONT_SIZES, MAX_TITLE_HEIGHT]);
      if (!size) throw new Error(`제목이 그림에 들어가지 않습니다: ${post.title}`);
      mkdirSync(path.dirname(fileOf(post)), { recursive: true });
      await page.screenshot({ path: fileOf(post), type: "jpeg", quality: 86 });
      console.log(`✓ ${nameOf(post)} (${size}px)`);
    }
  } finally {
    await browser.close();
  }
}

const everything = [...targets, ...i18nTargets];
const stale = everything.filter((p) => process.argv.includes("--all") || isStale(p));
/** 기록 파일 내용. 이름순으로 적어 차이가 작게 남는다 */
const manifestOf = (list) => `${JSON.stringify(Object.fromEntries([...list].sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map((p) => [nameOf(p), keyOf(p)])), null, 2)}\n`;

if (process.argv.includes("--check")) {
  if (stale.length > 0) {
    console.error(`✗ 대표 이미지가 없거나 제목과 다릅니다: ${stale.map(nameOf).join(", ")}\n  pnpm og 를 실행하고 만들어진 파일을 함께 커밋하세요.`);
    process.exit(1);
  }
  console.log(`✓ 대표 이미지 ${everything.length}장 확인 (번역본 ${i18nTargets.length}장)`);
} else {
  mkdirSync(OUT, { recursive: true });
  await render(stale);
  // 이 스크립트가 만들었지만 이제 공개 글이 아닌 그림만 지운다
  const live = new Set(everything.map(nameOf));
  for (const name of [...Object.keys(made), ...Object.keys(i18nMade)].filter((n) => !live.has(n))) rmSync(path.join(OUT, `${name}.jpg`), { force: true });
  writeFileSync(MANIFEST, manifestOf(targets));
  writeFileSync(I18N_MANIFEST, manifestOf(i18nTargets));
  console.log(`새로 만든 그림 ${stale.length}장, 전체 ${everything.length}장`);
}
