/** 글 대표 이미지(1200×675)의 그림. 글 주소로 모양을 정해 언제 만들어도 같은 그림이 나온다 */

const INK = "#16150F";
const PAPER = "#F4F2EC";
const RED = "#C23A0B";

/** 분류마다 다른 바탕과 그림. 목록에 없는 분류는 general 을 쓴다 */
const THEMES = {
  explainer: { label: "기술 해설", panel: RED, line: PAPER, mark: INK, draw: orbits },
  devlog: { label: "개발기", panel: INK, line: PAPER, mark: "#F0633A", draw: windows },
  "knowledge-management": { label: "지식 관리", panel: "#24477E", line: PAPER, mark: "#F28A66", draw: network },
  general: { label: "기록", panel: "#D9D3C4", line: INK, mark: RED, draw: bars },
};

/** 문자열에서 0~1 난수열을 만든다(mulberry32) */
function seeded(text) {
  let a = [...text].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

function orbits(rnd, { line, mark }) {
  const cx = 230 + rnd() * 60;
  const cy = 290 + rnd() * 90;
  const rings = range(5, (i) => {
    const r = 70 + i * 62;
    const turn = rnd() * 360;
    const dot = (turn * Math.PI) / 180;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${line}" stroke-width="3" ${i % 2 ? `stroke-dasharray="4 12" transform="rotate(${turn} ${cx} ${cy})"` : ""}/>
      <circle cx="${cx + r * Math.cos(dot)}" cy="${cy + r * Math.sin(dot)}" r="${9 + rnd() * 12}" fill="${i % 2 ? mark : line}"/>`;
  });
  return `${rings.join("")}<circle cx="${cx}" cy="${cy}" r="38" fill="${mark}"/>`;
}

function windows(rnd, { panel, line, mark }) {
  const count = 3 + Math.floor(rnd() * 2);
  const marked = Math.floor(rnd() * count);
  return range(count, (i) => {
    const w = 270 + rnd() * 90;
    const h = 190 + rnd() * 60;
    const x = 30 + i * 42 + rnd() * 30;
    const y = 50 + i * (430 / count) + rnd() * 24;
    const rows = range(4, (r) => `<path d="M${x + 24} ${y + 70 + r * 28}h${60 + rnd() * (w - 130)}" stroke="${line}" stroke-width="6" stroke-linecap="square"/>`);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${panel}" stroke="${line}" stroke-width="3"/>
      <rect x="${x}" y="${y}" width="${w}" height="38" fill="${i === marked ? mark : "none"}" stroke="${line}" stroke-width="3"/>${rows.join("")}`;
  }).join("");
}

function network(rnd, { line, mark, panel }) {
  // 격자 칸마다 하나씩 두어 겹치지 않게 한다
  const nodes = range(12, (i) => ({ x: 60 + (i % 3) * 150 + rnd() * 90, y: 60 + Math.floor(i / 3) * 155 + rnd() * 90, r: 9 + rnd() * 20 }));
  const hub = Math.floor(rnd() * nodes.length);
  const edges = nodes.flatMap((a, i) => {
    const near = nodes
      .map((b, j) => ({ b, j, d: Math.hypot(a.x - b.x, a.y - b.y) }))
      .filter(({ j }) => j > i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2);
    const long = i !== hub && rnd() > 0.45 ? [{ b: nodes[hub] }] : [];
    return [...near, ...long].map(({ b }) => `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="${line}" stroke-width="2.5" opacity="0.75"/>`);
  });
  const dots = nodes.map(({ x, y, r }, i) => `<circle cx="${x}" cy="${y}" r="${i === hub ? 40 : r}" fill="${i === hub ? mark : i % 3 ? line : panel}" stroke="${line}" stroke-width="3"/>`);
  return edges.join("") + dots.join("");
}

function bars(rnd, { line, mark }) {
  const marked = Math.floor(rnd() * 6);
  return range(6, (i) => {
    const h = 120 + rnd() * 430;
    return `<rect x="${40 + i * 70}" y="${675 - h}" width="46" height="${h}" fill="${i === marked ? mark : "none"}" stroke="${line}" stroke-width="3"/>`;
  }).join("");
}

/** 한국어 그림의 고정 문구. 영어·일본어는 content/i18n/og-words.json 에서 받는다 */
const KO_WORDS = { generated: "AI로 그린 그림", source: "그림:" };

/**
 * 언어마다 다른 글꼴과 줄바꿈.
 * 일본어는 Pretendard 에 한자가 없어 기기의 일본어 글꼴로 그리고, 띄어쓰기가 없어 keep-all 을 푼다.
 * 영어는 낱말 가운데서 끊지 않는다. 낱말이 칸보다 길면 글자 크기를 줄이는 쪽으로 넘어간다
 */
const TYPE = {
  ko: { font: '"Pretendard Variable"', wrap: "word-break: keep-all; overflow-wrap: anywhere;" },
  en: { font: '"Pretendard Variable"', wrap: "word-break: normal; overflow-wrap: normal;" },
  ja: { font: '"Hiragino Sans", "Noto Sans JP", "Yu Gothic"', wrap: "word-break: normal; line-break: strict; overflow-wrap: anywhere;" },
};

const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** 붙임표가 든 낱말(3-layer)이 줄 끝에서 끊기지 않게 묶는다 */
const keepHyphens = (html) => html.replace(/\S+-\S+/g, '<span style="white-space:nowrap">$&</span>');

/** "제목 — 부제", "질문? 부제" 를 큰 글과 작은 글로 나눈다 */
export function splitTitle(title) {
  const [, main, sub] = /^(.+?)\s+—\s+(.+)$/.exec(title) ?? /^(.+?\?)\s+(.+)$/.exec(title) ?? [null, title, ""];
  return { main, sub };
}

/**
 * 오른쪽 그림판. 새로 그린 그림은 가운데를 잘라 꽉 채우고, 공식 그림은 자르지 않고 통째로 놓는다.
 * 대표 그림이 없는 글은 분류별 도형을 그린다
 */
function artPanel({ slug, cover, coverUrl }, theme, words = KO_WORDS) {
  if (!cover) return { width: 460, html: `<svg width="460" height="675" viewBox="0 0 460 675">${theme.draw(seeded(slug), theme)}</svg>`, credit: "" };
  const official = cover.kind === "official";
  return {
    width: 560,
    html: `<div class="art ${official ? "whole" : "fill"}"><img src="${coverUrl}"></div>`,
    credit: official ? `${words.source} ${escape(cover.source.name)}` : words.generated,
  };
}

/**
 * coverUrl: 대표 그림을 data: 주소로 바꾼 것
 * lang, words: 번역본 그림일 때의 언어와 고정 문구. 적지 않으면 한국어
 */
export function ogHtml({ slug, title, date, category, cover, coverUrl, lang = "ko", words }) {
  const key = THEMES[category] ? category : "general";
  const theme = THEMES[key];
  return frame({ ...splitTitle(title), label: words?.themes[key] ?? theme.label, stamp: date.slice(0, 10).replaceAll("-", "."), art: artPanel({ slug, cover, coverUrl }, theme, words), panel: theme.panel, lang });
}

/** 자기 그림이 없는 페이지가 함께 쓰는 사이트 공용 그림. 글의 대표 그림 몇 장을 위아래로 쌓는다 */
export function siteHtml({ title, label, coverUrls, lang = "ko", words = KO_WORDS }) {
  const html = `<div class="stack">${coverUrls.map((url) => `<img src="${url}">`).join("")}</div>`;
  return frame({ main: title, sub: "", label, stamp: "", art: { width: 560, html, credit: words.generated }, panel: THEMES.general.panel, lang });
}

function frame({ main, sub, label, stamp, art, panel, lang = "ko" }) {
  const { font, wrap } = TYPE[lang];
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 675px; overflow: hidden; display: grid; grid-template-columns: ${1200 - art.width}px ${art.width}px; font-family: ${font}; color: ${INK}; background: ${PAPER}; }
  main { display: flex; flex-direction: column; padding: 48px 44px 44px 56px; background: linear-gradient(rgba(44,82,140,.09) 1px, transparent 1px) 0 -1px / 32px 32px, linear-gradient(90deg, rgba(44,82,140,.09) 1px, transparent 1px) -1px 0 / 32px 32px; }
  header { display: flex; justify-content: space-between; border-top: 4px solid ${INK}; padding-top: 16px; font-size: 26px; font-weight: 700; }
  h1 { margin-top: auto; font-weight: 800; letter-spacing: -0.045em; line-height: 1.14; ${wrap} text-wrap: balance; }
  p { margin-top: 22px; font-size: 31px; font-weight: 600; line-height: 1.35; letter-spacing: -0.02em; ${lang === "ko" ? "word-break: keep-all;" : wrap} color: #3B3830; }
  footer { margin-top: auto; font-size: 30px; font-weight: 800; letter-spacing: -0.03em; }
  footer::before { content: ""; display: inline-block; width: 20px; height: 20px; margin-right: 12px; background: ${RED}; }
  footer small { float: right; margin-top: 10px; font-size: 20px; font-weight: 500; letter-spacing: -0.02em; color: #6A6659; }
  svg { display: block; background: ${panel}; }
  .art { display: grid; align-items: center; height: 675px; background: #D9D3C4; }
  .art img { display: block; width: 100%; }
  .art.fill img { height: 675px; object-fit: cover; }
  .stack { display: grid; grid-auto-rows: 1fr; gap: 4px; height: 675px; background: ${PAPER}; }
  .stack img { display: block; width: 100%; height: 100%; min-height: 0; object-fit: cover; }
</style>
<main><header><span>${label}</span><span>${stamp}</span></header>
<h1>${keepHyphens(escape(main)).replaceAll("\n", "<br>")}</h1>${sub ? `<p>${escape(sub)}</p>` : ""}<footer>GoTechy${art.credit && `<small>${art.credit}</small>`}</footer></main>
${art.html}</html>`;
}
