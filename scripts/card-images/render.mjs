#!/usr/bin/env node
/**
 * 카드 그림 가운데 글자나 코드 그림이 들어가는 것을 그린다. make.py 가 부른다.
 *   node scripts/card-images/render.mjs <일감.json>
 * 일감: [{ out, view: "share"|"basic", id, title, text, head?, credit?, picture?(PNG 경로), ink?, band?, end? }]
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { colorsOf, glyph, glyphName } from "./glyphs.mjs";

const SIZE = 800;
const PAD = 48;
const HEAD_BOTTOM = 754;
const HEAD_MAX = 190;
const HEAD_GAP = 14; // 그림과 제목 사이
const FONT = { from: 84, to: 50, step: 2 };
const DARK = "#15140f";
const PRETENDARD = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function html(job) {
  const [ground, a, b] = colorsOf(job.id);
  const drawn = !job.picture;
  const pic = drawn
    ? `<div class="${job.view === "share" ? "glyph up" : "glyph"}">${glyph(glyphName(job.text))}</div>`
    : `<img src="data:image/png;base64,${readFileSync(job.picture, "base64")}" alt="">`;
  const words = job.head ? job.head.map((l) => `<span>${esc(l)}</span>`).join("") : esc(job.title);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" href="${PRETENDARD}"><style>
    * { margin: 0; box-sizing: border-box; }
    body { position: relative; width: ${SIZE}px; height: ${SIZE}px; overflow: hidden; font-family: "Pretendard Variable"; word-break: keep-all; overflow-wrap: anywhere;
      background: ${ground}; color: ${drawn ? DARK : job.ink}; --k: ${DARK}; --a: ${a}; --b: ${b}; --w: #fff; }
    img { position: absolute; inset: 0; width: 100%; height: 100%; }
    .glyph { position: absolute; inset: 100px 60px; } .glyph.up { inset: 44px 80px 260px; } svg { width: 100%; height: 100%; }
    .band { position: absolute; inset: 568px 0 0; background: ${job.band ?? "none"}; }
    h1 { position: absolute; left: ${PAD}px; width: ${SIZE - PAD * 2}px; font-weight: 800; line-height: 1.16; letter-spacing: -.025em; }
    h1 span { display: block; white-space: nowrap; }
    p { position: absolute; left: ${PAD}px; right: ${PAD}px; bottom: 16px; font-size: 21px; font-weight: 600; }
  </style></head><body>${pic}${job.view === "share" ? `${job.band ? '<div class="band"></div>' : ""}<h1>${words}</h1>${job.credit ? `<p>${esc(job.credit)}</p>` : ""}` : ""}</body></html>`;
}

/** 제목 자리에 맞는 가장 큰 글자. 짧은 제목이 없는 카드는 원래 제목을 낱말 단위로 줄인다 */
function fitHeadline({ font, max, bottom }) {
  const h1 = document.querySelector("h1");
  if (!h1) return true;
  const fits = () => h1.offsetHeight <= max && h1.scrollWidth <= h1.clientWidth;
  for (let px = font.from; px >= font.to; px -= font.step) {
    h1.style.fontSize = `${px}px`;
    if (fits()) break;
  }
  let words = h1.children.length ? [] : h1.textContent.split(" ");
  while (!fits() && words.length > 1) {
    words = words.slice(0, -1);
    h1.textContent = `${words.join(" ").replace(/[,.:;(]+$/, "")}…`;
  }
  h1.style.top = `${bottom - h1.offsetHeight}px`;
  return fits();
}

export async function render(jobs) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
    for (const job of jobs) {
      await page.setContent(html(job), { waitUntil: "networkidle" });
      const ready = await page.evaluate(async () => {
        await document.fonts.ready;
        const images = [...document.images].every((i) => i.complete && i.naturalWidth > 0);
        const text = !document.querySelector("h1") || [...document.fonts].some((f) => f.family.includes("Pretendard") && f.status === "loaded");
        return { images, text };
      });
      if (!ready.text) throw new Error("글꼴(Pretendard)을 받지 못했습니다. 인터넷 연결을 확인하고 다시 실행하세요.");
      if (!ready.images) throw new Error(`그림을 읽지 못했습니다: ${job.out}`);
      const bottom = HEAD_BOTTOM - (job.credit ? 6 : 0);
      const max = job.picture ? Math.min(HEAD_MAX, bottom - (job.end ?? 0) * SIZE - HEAD_GAP) : HEAD_MAX;
      if (!(await page.evaluate(fitHeadline, { font: FONT, max, bottom }))) throw new Error(`제목이 그림에 들어가지 않습니다: ${job.title}`);
      await page.screenshot({ path: job.out });
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await render(JSON.parse(readFileSync(process.argv[2], "utf8")));
}
