/** 증거 카드: 표지는 그림 한 장, 안쪽은 한 장에 한 가지 말과 진짜 화면 하나. 규칙은 ../evidence.mjs 가 본다. */
import path from "node:path";
import { amountOf, CUT } from "../evidence.mjs";
import { esc, fileUrl, page, prop, say } from "./base.mjs";

const FONTS = path.resolve(import.meta.dirname, "../../../public/fonts");

const CSS = `
  body { background: var(--ground); color: #fff; }
  .art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .post { top: auto; bottom: 0; height: auto; mask-image: linear-gradient(transparent, #000 5%); }
  .card { position: absolute; left: 72px; right: 72px; top: 140px; bottom: 140px; display: flex; flex-direction: column; justify-content: space-between; gap: 40px; }
  .body { margin-top: 26px; font-size: 43px; line-height: 1.46; font-weight: 600; text-wrap: balance; }
  .panel { background: #FBFAF5; color: #17201B; border-radius: 26px; overflow: hidden; }
  .head { display: flex; flex-wrap: wrap; gap: 0 28px; padding: 22px 40px; background: #E7E6DD; color: #3E4943; font-size: 36px; font-weight: 700; }
  .head .file { color: #17201B; }
  .screen { padding: 30px 0 34px; font: 600 37px/1.5 Menlo, monospace; letter-spacing: -.02em; white-space: pre-wrap; word-break: normal; overflow-wrap: anywhere; }
  .screen p { padding: 0 40px; } .screen .res { color: #59635D; } .screen .cmd:not(:first-child) { margin-top: 24px; } .screen .blank { height: 24px; } .config .res:not(.cut) { color: inherit; }
  .screen .hot { margin: 10px 20px 0; padding: 10px 20px; border-radius: 14px; background: var(--mark); color: #fff; font-weight: 700; }
  .screen .hot:not(:last-child) { margin-bottom: 10px; }
  .bar { padding: 0 40px; margin-top: 28px; display: grid; grid-template-columns: 1fr auto; align-items: end; row-gap: 12px; }
  .bar .name { font-size: 42px; font-weight: 700; } .bar .value { font-size: 64px; line-height: 1; font-weight: 800; letter-spacing: -.03em; }
  .bar i { grid-column: 1 / 3; height: 44px; border-radius: 10px; background: #C9CBC1; } .bar.hot i { background: var(--mark); }
  .bars { padding-bottom: 36px; } .foot { padding: 34px 40px 0; font-size: 38px; font-weight: 600; color: #3E4943; }
  .type { padding: 30px 40px 40px; font: 84px/1.75 "Evidence Type"; font-palette: light; letter-spacing: normal; color: #17201B; }
  .type p { white-space: nowrap; } .type .narrow { width: 4.5em; white-space: normal; line-height: 1.5; } .type div + div { border-top: 3px solid #E7E6DD; } .type .narrow { padding: 14px 0; }
  .steps { padding: 14px 40px; } .step { display: flex; align-items: center; gap: 28px; padding: 24px 0; } .step + .step { border-top: 3px solid #E7E6DD; }
  .num { flex: none; width: 64px; height: 64px; border-radius: 50%; background: var(--mark); color: #fff; display: grid; place-items: center; font-size: 38px; font-weight: 800; } .what { font-size: 42px; line-height: 1.36; font-weight: 700; }
  .note { margin-top: 30px; font-size: 40px; line-height: 1.46; font-weight: 600; }
  .end { width: fit-content; margin-top: 30px; padding: 14px 30px 16px; border-radius: 18px; background: #fff; color: var(--ground); font-size: 40px; font-weight: 800; }
`;

const head = ({ env, file }) => `<div class="head">${file ? prop(file, "file", "font-size:36px") : ""}${say(env)}</div>`;

/** 저장된 출력의 줄. 크기와 겹침을 검사받도록 다른 글처럼 say 로 넣는다 */
function shown(text, hot) {
  if (!text) return '<div class="blank"></div>';
  return say({ text }, text === hot ? "hot" : text.startsWith("$ ") ? "cmd" : text === CUT ? "res cut" : "res");
}
const screen = (evidence) => `${head(evidence)}<div class="screen ${evidence.kind}">${evidence.show.map((line) => shown(line, evidence.hot)).join("")}</div>`;

function bars(evidence) {
  const amounts = evidence.rows.map((row) => amountOf(row.value.text).value);
  const rows = evidence.rows.map((row, i) => `<div class="bar ${row.label.text === evidence.hot ? "hot" : ""}">${say(row.label, "name")}${say(row.value, "value")}<i style="width:${((amounts[i] / Math.max(...amounts)) * 100).toFixed(1)}%"></i></div>`);
  return `${head(evidence)}<div class="bars">${rows.join("")}${evidence.foot ? say(evidence.foot, "foot") : ""}</div>`;
}

const steps = (evidence) => `<div class="steps">${evidence.steps.map((step, i) => `<div class="step">${prop(String(i + 1), "num")}${say(step, "what")}</div>`).join("")}</div>`;

/** 글꼴 파일로 글자를 그대로 그린다. 물든 색도 글꼴이 입히고, 여기서는 색을 더하지 않는다 */
function type(evidence) {
  const rows = evidence.rows.map(({ line, marks, isNarrow }) => `<div data-marks="${esc(JSON.stringify(marks))}">${say(line, isNarrow ? "narrow" : "")}</div>`);
  return `${head(evidence)}<div class="type">${rows.join("")}</div>`;
}

const DRAW = { terminal: screen, config: screen, bars, steps, font: type };

const cover = ({ image, post_cover }, { assets, postCover }) => (image || post_cover ? `<img class="art ${image ? "" : "post"}" src="${fileUrl(image ? path.join(assets, `${image}.png`) : postCover)}" alt="">` : "");

const fontFace = (font) => (font ? `@font-face { font-family: "Evidence Type"; src: url("${fileUrl(path.join(FONTS, font))}") format("woff2"); }` : "");

/** card.alert 는 바탕까지, evidence.alert 는 표시한 줄만 경고의 색으로 바꾼다 */
export function evidenceCard(card, { colors, ...place }) {
  const { evidence } = card;
  const isCover = card.image || card.post_cover;
  const ground = card.alert ? colors.alert : (isCover && colors.cover) || colors.base;
  const mark = evidence?.alert ? colors.alert : ground;
  const proof = evidence ? `<div><div class="panel">${DRAW[evidence.kind](evidence)}</div>${card.note ? say(card.note, "note") : ""}${card.end ? say(card.end, "end") : ""}</div>` : "";
  return page({ width: 1080, height: 1350, css: `:root { --ground: ${ground}; --mark: ${mark}; } ${fontFace(evidence?.font)} ${CSS}`, body: `${cover(card, place)}<div class="card"><div>${say(card.title, "fit", "--max:98")}${say(card.body, "body")}</div>${proof}</div>` });
}
