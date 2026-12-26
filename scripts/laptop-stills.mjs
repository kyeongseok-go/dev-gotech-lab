/**
 * 홈 첫 장면의 정지 그림을 3D 에서 찍어 낸다. 모형이나 카메라를 고치면 다시 돌린다.
 *   node scripts/laptop-stills.mjs http://localhost:3000
 * 띄워 둔 홈을 열어 스크롤을 옮기고, 바탕을 비운 채 캔버스만 찍어 public/images/laptop 에 둔다.
 * 날마다 바뀌는 글이 그림에 박히지 않게 화면의 카드뉴스는 빈 면으로 둔다.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/images/laptop");
const SITE = process.argv[2] ?? "http://localhost:3000";
const DESKTOP = { width: 1450, height: 1000 };
const PHONE = { width: 468, height: 812 };
const SETTLE_MS = 2500;
/** clip 은 창에서 그 그림이 차지하는 자리. laptop.css 의 .lap-poster 와 같은 비율이다 */
const POSTER = { x: 365, y: 20, width: 1300, height: 1000 };
const SHOTS = [
  { name: "hero", view: DESKTOP, t: 0, clip: POSTER, scale: 1 },
  { name: "hero-phone", view: PHONE, t: 0, clip: { x: 0, y: 85, width: 468, height: 336 }, scale: 780 / 468 },
  { name: "open", view: DESKTOP, t: 0.32, clip: { x: 0, y: 0, width: 1000, height: 1000 }, scale: 1 },
  ...[1, 2, 3, 4].map((i) => ({ name: `layer-${i}`, view: DESKTOP, t: 0.355 + 0.101 * (i + 0.5), clip: { x: 600, y: 100, width: 850, height: 680 }, scale: 1000 / 850 })),
];

/** 카드뉴스 화면(1440x900)에는 글과 그림을 그리지 않는다 */
function blankCards() {
  const isCard = (c) => c.canvas.width === 1440 && c.canvas.height === 900;
  const proto = CanvasRenderingContext2D.prototype;
  for (const name of ["fillText", "drawImage"]) {
    const original = proto[name];
    proto[name] = function (...args) { if (!isCard(this)) original.apply(this, args); };
  }
}
/** 캔버스 말고는 모두 숨기고 바탕을 비운다 */
const ONLY_CANVAS = `html, body, body * { background: transparent !important; } body * { visibility: hidden !important; } .lap-canvas { visibility: visible !important; width: 100vw !important; }`;

/** 찍은 그림을 clip 자리에 놓고 줄여 webp 로 바꾼다. 창 밖으로 나간 쪽은 빈 채로 둔다 */
async function toWebp({ png, width, height, shownWidth, shownHeight }) {
  const bytes = Uint8Array.from(atob(png), (ch) => ch.charCodeAt(0));
  const picture = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = new OffscreenCanvas(width, height);
  const pen = canvas.getContext("2d");
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, 0, 0, shownWidth, shownHeight);
  const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.82 });
  return [...new Uint8Array(await blob.arrayBuffer())];
}

async function shoot(browser, { name, view, t, clip, scale }) {
  const page = await browser.newPage({ viewport: view, deviceScaleFactor: 2 });
  await page.addInitScript(blankCards);
  await page.goto(SITE, { waitUntil: "networkidle" });
  await page.evaluate((at) => {
    const story = document.querySelector(".lap");
    window.scrollTo({ top: Math.max(1, (story.offsetHeight - window.innerHeight) * at), behavior: "instant" });
  }, t);
  await page.waitForSelector(".lap[data-live]", { state: "attached" });
  await page.addStyleTag({ content: ONLY_CANVAS });
  await page.waitForTimeout(SETTLE_MS);
  const shown = { ...clip, width: Math.min(clip.width, view.width - clip.x), height: Math.min(clip.height, view.height - clip.y) };
  const png = (await page.screenshot({ clip: shown, omitBackground: true })).toString("base64");
  const [width, height, shownWidth, shownHeight] = [clip.width, clip.height, shown.width, shown.height].map((px) => Math.round(px * scale));
  const webp = Buffer.from(await page.evaluate(toWebp, { png, width, height, shownWidth, shownHeight }));
  writeFileSync(path.join(OUT, `${name}.webp`), webp);
  console.log(`${name}.webp ${width}x${height} ${(webp.length / 1024).toFixed(1)}KB`);
  await page.close();
}

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
try {
  for (const shot of SHOTS) await shoot(browser, shot);
} finally {
  await browser.close();
}
