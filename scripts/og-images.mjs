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
const MAX_TITLE_HEIGHT = 330;
const FONT_SIZES = [112, 98, 84, 78, 72, 66, 60, 54, 48];

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const fileOf = (slug) => path.join(OUT, `${slug}.jpg`);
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
const keyOf = (target) => (target === SITE_CARD ? siteKey(target) : postKey(target));
const withCoverUrl = (post) => (post.cover ? { ...post, coverUrl: coverDataUrl(post) } : post);

const posts = readJson(path.join(ROOT, ".velite/blogs.json")).filter((p) => !p.draft);
if (posts.some((p) => p.slug === SITE_CARD.slug)) throw new Error(`글 주소 ${SITE_CARD.slug} 은 사이트 공용 그림이 쓰는 이름입니다`);
const targets = [...posts, SITE_CARD];
const made = existsSync(MANIFEST) ? readJson(MANIFEST) : {};
const isStale = (post) => made[post.slug] !== keyOf(post) || !existsSync(fileOf(post.slug));

async function render(stale) {
  const { chromium } = await import("@playwright/test");
  const { ogHtml, siteHtml } = await import("./og-template.mjs");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 675 } });
    for (const post of stale) {
      const html = post === SITE_CARD ? siteHtml({ ...post, coverUrls: post.covers.map(coverDataUrl) }) : ogHtml(withCoverUrl(post));
      await page.setContent(html, { waitUntil: "networkidle" });
      const hasFont = await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].some((f) => f.family.includes("Pretendard") && f.status === "loaded");
      });
      if (!hasFont) throw new Error("글꼴(Pretendard)을 받지 못했습니다. 인터넷 연결을 확인하고 다시 실행하세요.");
      const size = await page.evaluate(([sizes, max]) => {
        const h1 = document.querySelector("h1");
        return sizes.find((px) => {
          h1.style.fontSize = `${px}px`;
          return h1.offsetHeight <= max && h1.scrollWidth <= h1.clientWidth;
        });
      }, [FONT_SIZES, MAX_TITLE_HEIGHT]);
      if (!size) throw new Error(`제목이 그림에 들어가지 않습니다: ${post.title}`);
      await page.screenshot({ path: fileOf(post.slug), type: "jpeg", quality: 86 });
      console.log(`✓ ${post.slug} (${size}px)`);
    }
  } finally {
    await browser.close();
  }
}

const stale = targets.filter((p) => process.argv.includes("--all") || isStale(p));

if (process.argv.includes("--check")) {
  if (stale.length > 0) {
    console.error(`✗ 대표 이미지가 없거나 제목과 다릅니다: ${stale.map((p) => p.slug).join(", ")}\n  pnpm og 를 실행하고 만들어진 파일을 함께 커밋하세요.`);
    process.exit(1);
  }
  console.log(`✓ 대표 이미지 ${targets.length}장 확인`);
} else {
  mkdirSync(OUT, { recursive: true });
  await render(stale);
  // 이 스크립트가 만들었지만 이제 공개 글이 아닌 그림만 지운다
  const live = new Set(targets.map((p) => p.slug));
  for (const slug of Object.keys(made).filter((s) => !live.has(s))) rmSync(fileOf(slug), { force: true });
  const sorted = [...targets].sort((a, b) => a.slug.localeCompare(b.slug));
  writeFileSync(MANIFEST, `${JSON.stringify(Object.fromEntries(sorted.map((p) => [p.slug, keyOf(p)])), null, 2)}\n`);
  console.log(`새로 만든 그림 ${stale.length}장, 전체 ${targets.length}장`);
}
