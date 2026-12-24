#!/usr/bin/env node
/**
 * 원본 그림 한 장에서 대표 그림 세 크기(1600·1080·480px WebP)를 만든다. 비율과 내용은 바꾸지 않는다.
 *
 *   node scripts/cover-images.mjs <원본.png> <이름>   → public/images/covers/<이름>.webp, -1080, -480
 *
 * 크롬이 필요하다: pnpm exec playwright install chromium (og-images.mjs 와 같다)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const OUT = path.resolve(import.meta.dirname, "../public/images/covers");
/** 폭마다 넘기지 않을 용량. 넘으면 화질을 조금씩 낮춘다 */
const SIZES = [
  { width: 1600, suffix: "", maxKB: 150 },
  { width: 1080, suffix: "-1080", maxKB: 90 },
  { width: 480, suffix: "-480", maxKB: 28 },
];
const QUALITIES = [0.86, 0.82, 0.78, 0.74, 0.7, 0.66, 0.62, 0.58, 0.54, 0.5, 0.46, 0.42];

const [, , source, name] = process.argv;
if (!source || !/^[a-z0-9-]+$/.test(name ?? "")) {
  console.error("사용법: node scripts/cover-images.mjs <원본.png> <영문 소문자 이름>");
  process.exit(1);
}

const mime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }[path.extname(source).toLowerCase()];
if (!mime) throw new Error(`읽을 수 없는 형식입니다: ${source}`);
const dataUrl = `data:${mime};base64,${readFileSync(source).toString("base64")}`;

/** 브라우저 안에서 실행된다. 절반씩 줄여 가는 선을 매끄럽게 지킨다 */
async function encode({ dataUrl, width, maxBytes, qualities }) {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  if (image.naturalWidth < width) throw new Error(`원본 폭 ${image.naturalWidth}px 이 ${width}px 보다 작습니다`);
  const draw = (from, w, h) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(from, 0, 0, w, h);
    return canvas;
  };
  const height = Math.round((image.naturalHeight / image.naturalWidth) * width);
  let current = draw(image, image.naturalWidth, image.naturalHeight);
  while (current.width / 2 > width) current = draw(current, Math.round(current.width / 2), Math.round(current.height / 2));
  const final = draw(current, width, height);
  for (const quality of qualities) {
    const url = final.toDataURL("image/webp", quality);
    const base64 = url.slice(url.indexOf(",") + 1);
    if (base64.length * 0.75 <= maxBytes || quality === qualities.at(-1)) return { base64, quality, height };
  }
}

const browser = await chromium.launch();
try {
  mkdirSync(OUT, { recursive: true });
  const page = await browser.newPage();
  for (const { width, suffix, maxKB } of SIZES) {
    const { base64, quality, height } = await page.evaluate(encode, { dataUrl, width, maxBytes: maxKB * 1024, qualities: QUALITIES });
    const bytes = Buffer.from(base64, "base64");
    writeFileSync(path.join(OUT, `${name}${suffix}.webp`), bytes);
    if (bytes.length > maxKB * 1024) console.warn(`! ${maxKB}KB 를 넘습니다. 무늬가 덜 복잡한 그림을 고르는 것이 좋습니다`);
    console.log(`✓ ${name}${suffix}.webp ${width}×${height} ${Math.round(bytes.length / 1024)}KB (화질 ${quality})`);
  }
} finally {
  await browser.close();
}
