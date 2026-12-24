#!/usr/bin/env node
/**
 * 공개 글마다 대표 이미지(og:image)를 만든다.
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
const coverBytes = ({ cover }) => readFileSync(path.join(ROOT, "public", cover.src));
/** 대표 그림에서 공유 이미지에 들어가는 것: 출처 표시와 파일 내용 */
const coverKey = (post) => [post.cover.source?.name ?? post.cover.kind, createHash("sha256").update(coverBytes(post)).digest("hex").slice(0, 12)];
/** 그림에 들어가는 값. 달라지면 다시 만든다 */
const keyOf = (post) => [post.title, post.date.slice(0, 10), post.category ?? "", ...(post.cover ? coverKey(post) : [])].join(" | ");
const withCoverUrl = (post) => (post.cover ? { ...post, coverUrl: `data:image/webp;base64,${coverBytes(post).toString("base64")}` } : post);

const posts = readJson(path.join(ROOT, ".velite/blogs.json")).filter((p) => !p.draft);
const made = existsSync(MANIFEST) ? readJson(MANIFEST) : {};
const isStale = (post) => made[post.slug] !== keyOf(post) || !existsSync(fileOf(post.slug));

async function render(targets) {
  const { chromium } = await import("@playwright/test");
  const { ogHtml } = await import("./og-template.mjs");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 675 } });
    for (const post of targets) {
      await page.setContent(ogHtml(withCoverUrl(post)), { waitUntil: "networkidle" });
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

const stale = posts.filter((p) => process.argv.includes("--all") || isStale(p));

if (process.argv.includes("--check")) {
  if (stale.length > 0) {
    console.error(`✗ 대표 이미지가 없거나 제목과 다릅니다: ${stale.map((p) => p.slug).join(", ")}\n  pnpm og 를 실행하고 만들어진 파일을 함께 커밋하세요.`);
    process.exit(1);
  }
  console.log(`✓ 대표 이미지 ${posts.length}장 확인`);
} else {
  mkdirSync(OUT, { recursive: true });
  await render(stale);
  // 이 스크립트가 만들었지만 이제 공개 글이 아닌 그림만 지운다
  const live = new Set(posts.map((p) => p.slug));
  for (const slug of Object.keys(made).filter((s) => !live.has(s))) rmSync(fileOf(slug), { force: true });
  const sorted = [...posts].sort((a, b) => a.slug.localeCompare(b.slug));
  writeFileSync(MANIFEST, `${JSON.stringify(Object.fromEntries(sorted.map((p) => [p.slug, keyOf(p)])), null, 2)}\n`);
  console.log(`새로 만든 그림 ${stale.length}장, 전체 ${posts.length}장`);
}
