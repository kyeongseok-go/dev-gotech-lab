/** 증거 카드: 위 절반은 증거, 아래 절반은 주장 한 줄과 세 줄. 안쪽 장은 증거만 바뀌고 나머지는 늘 같은 자리에 있다. 규칙은 ../evidence.mjs 가 본다. */
import path from "node:path";
import { amountOf, CUT, shareOf } from "../evidence.mjs";
import { esc, fileUrl, page, prop, say } from "./base.mjs";
import { LOOKS } from "./evidence-looks.mjs";

const FONTS = path.resolve(import.meta.dirname, "../../../public/fonts");
const SENDER = "고텍이";
/** 증거 속 글자는 휴대폰에서도 읽히게 이보다 작게 쓰지 않는다 */
const MIN_EVIDENCE = 40;
/** 고정폭 글꼴의 글자 폭(em)과, 화면 한 줄에 쓸 폭. 줄이 짧으면 글자를 키운다 */
const MONO = { width: 0.585, room: 916, min: 42, max: 52, hot: 68, digits: 120 };
const monoSize = (text, max) => Math.min(max, Math.floor(MONO.room / (text.length * MONO.width)));

/** 위아래 135px 은 정사각으로 잘리면 없어진다. 거기에는 번호, 증거의 이름, 보내는 사람만 둔다 */
const CSS = `
  body { background: var(--ground); color: #fff; }
  .top { position: absolute; inset: 0 0 auto; height: 734px; }
  .head { position: absolute; left: 72px; right: 72px; top: 48px; height: 68px; display: flex; align-items: center; gap: 24px; font-size: 42px; font-weight: 700; }
  .no { flex: none; width: 64px; height: 64px; display: grid; place-items: center; font-size: 42px; font-weight: 800; }
  .room { position: absolute; left: 72px; right: 72px; top: 150px; height: 548px; display: flex; flex-direction: column; justify-content: center; }
  .edge { position: absolute; left: 0; top: 0; }
  .claim { position: absolute; left: 70px; top: 790px; font-size: 96px; line-height: 1.16; font-weight: 800; letter-spacing: -.04em; white-space: nowrap; }
  .body { position: absolute; left: 72px; top: 928px; font-size: 46px; line-height: 1.5; font-weight: 600; white-space: nowrap; }
  .foot { position: absolute; left: 72px; right: 72px; top: 1246px; display: flex; justify-content: space-between; align-items: baseline; font-size: 37px; line-height: 1.3; font-weight: 600; } .foot .who { font-weight: 800; }
  .character { position: absolute; }
  .screen { font: 600 42px/1.42 Menlo, monospace; letter-spacing: -.02em; white-space: pre-wrap; word-break: normal; overflow-wrap: anywhere; }
  .screen .cmd:not(:first-child) { margin-top: 12px; } .screen .hot { font-weight: 700; line-height: 1.2; white-space: pre; } .screen .cut { line-height: .9; } .file { width: fit-content; margin-bottom: 30px; font-weight: 700; }
  .bar { display: grid; grid-template-columns: 1fr auto; align-items: end; row-gap: 14px; } .bar + .bar { margin-top: 38px; }
  .bar .name { font-size: 46px; font-weight: 700; } .bar .value { font-size: 80px; line-height: 1; font-weight: 800; letter-spacing: -.03em; } .bar i { grid-column: 1 / 3; height: 92px; }
  .aside { margin-top: 34px; font-size: 42px; font-weight: 600; }
  .count + .count { margin-top: 44px; } .count .line { display: flex; align-items: baseline; font-size: 46px; font-weight: 700; } .count .all { margin-left: auto; } .count .of { margin-left: 10px; } .count .some { margin-left: 18px; font-size: 80px; line-height: 1; font-weight: 800; }
  .cells { margin-top: 14px; display: grid; grid-template-columns: repeat(22, 1fr); gap: 8px 6px; } .cells i { height: 56px; }
  .type { font: 100px/1.7 "Evidence Type"; font-palette: light; letter-spacing: normal; } .type p { white-space: nowrap; } .type.many { font-size: 88px; line-height: 1.52; } .type .narrow p { white-space: normal; } .type .narrow { width: 4.9em; margin-top: 16px; padding: 2px 30px 12px; font-size: 82px; line-height: 1.28; }
  .step { display: flex; align-items: center; gap: 32px; padding: 34px 0; } .num { flex: none; width: 88px; height: 88px; border-radius: 50%; display: grid; place-items: center; font-size: 48px; font-weight: 800; } .what { font-size: 50px; line-height: 1.3; font-weight: 700; }
`;

const COVER = `
  body { background: var(--ground); color: #fff; }
  .art { position: absolute; left: 50%; transform: translateX(-50%); } .new { mask-image: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent), linear-gradient(transparent, #000 4%, #000 99%, transparent); mask-composite: intersect; }
  .post { left: 0; top: 135px; width: 1080px; height: 810px; transform: none; object-fit: cover; }
  .claim { position: absolute; left: 68px; right: 60px; top: 972px; line-height: 1.14; font-weight: 800; letter-spacing: -.045em; white-space: nowrap; }
  .foot { position: absolute; left: 72px; right: 72px; top: 1246px; display: flex; justify-content: space-between; align-items: baseline; font-size: 40px; line-height: 1.3; font-weight: 700; } .foot .who { font-weight: 800; }
  .letters { position: absolute; font-family: "Evidence Type"; font-palette: light; line-height: 1; color: #1B2233; white-space: nowrap; }
`;

/** 저장된 출력의 줄. 크기와 겹침을 검사받도록 다른 글처럼 say 로 넣는다. 표시한 줄은 한 줄에 들어가는 만큼 키운다 */
function shown(text, { hot, isClean }) {
  if (text === hot) return say({ text }, isClean ? "hot clean" : "hot", `font-size:${monoSize(text, /^\d+$/.test(text) ? MONO.digits : MONO.hot)}px`);
  return say({ text }, text.startsWith("$ ") ? "cmd" : text === CUT ? "res cut" : "res");
}
function screen(evidence) {
  const { file, show, hot } = evidence;
  const longest = show.filter((line) => line !== hot).reduce((a, b) => (b.length > a.length ? b : a), "");
  const size = Math.max(MONO.min, monoSize(longest, MONO.max));
  return `${file ? prop(file, "file", "display:block;font-size:42px") : ""}<div class="screen" style="font-size:${size}px">${show.filter(Boolean).map((line) => shown(line, evidence)).join("")}</div>`;
}

function bars(evidence) {
  const amounts = evidence.rows.map((row) => amountOf(row.value.text).value);
  const rows = evidence.rows.map((row, i) => `<div class="bar ${row.label.text === evidence.hot ? "hot" : ""}">${say(row.label, "name")}${say(row.value, "value")}<i style="width:${((amounts[i] / Math.max(...amounts)) * 100).toFixed(1)}%"></i></div>`);
  return `${rows.join("")}${evidence.foot ? say(evidence.foot, "aside") : ""}`;
}

function count({ rows }) {
  return rows.map((row) => {
    const { total, hit } = shareOf(row);
    return `<div class="count"><div class="line">${say(row.label)}${say(row.total, "all")}${prop("중", "of")}${say(row.hit, hit ? "some" : "some zero")}</div><div class="cells">${Array.from({ length: total }, (_, i) => `<i class="${i < hit ? "is" : ""}"></i>`).join("")}</div></div>`;
  }).join("");
}

const steps = (evidence) => evidence.steps.map((step, i) => `<div class="step">${prop(String(i + 1), "num")}${say(step, "what")}</div>`).join("");

/** 글꼴 파일로 글자를 그대로 그린다. 물든 색도 글꼴이 입히고, 여기서는 색을 더하지 않는다 */
const marked = (marks) => `data-marks="${esc(JSON.stringify(marks))}"`;
const type = ({ rows }) => `<div class="type ${rows.length > 3 ? "many" : ""}">${rows.map(({ line, marks, isNarrow }) => `<div class="${isNarrow ? "narrow" : ""}" ${marked(marks)}>${say(line)}</div>`).join("")}</div>`;

const DRAW = { terminal: screen, config: screen, bars, count, steps, font: type };

const fontFace = (font) => (font ? `@font-face { font-family: "Evidence Type"; src: url("${fileUrl(path.join(FONTS, font))}") format("woff2"); }` : "");
const foot = (line) => `<div class="foot" data-outer>${say(line)}${prop(SENDER, "who")}</div>`;

/** 표지 그림의 빈 활자 위에 글자를 하나씩 얹는다. 빈칸의 폭은 없앤다. 자리는 그림을 놓은 뒤의 카드 좌표다 */
function letters({ line, marks, left, top, size, step }) {
  const { advance, space } = { advance: 0.93, space: 0.31 };
  const gap = step - size * advance;
  return `<div class="letters" ${marked(marks)} style="left:${left}px;top:${top}px;font-size:${size}px;letter-spacing:${gap}px;word-spacing:${-(size * space + gap)}px">${say(line)}</div>`;
}

function cover(card, { assets, postCover }) {
  const { width = 1080, top = 0 } = card.place ?? {};
  const art = card.image ? `<img class="art new" src="${fileUrl(path.join(assets, `${card.image}.png`))}" alt="" style="width:${width}px;top:${top}px">` : `<img class="art post" src="${fileUrl(postCover)}" alt="">`;
  return `${art}${card.letters ? letters(card.letters) : ""}${say(card.title, "claim fit", "--max:104")}${foot(card.body)}`;
}

/** 캐릭터는 증거와 아래 절반의 경계에 발을 딛는다 */
const character = ({ character: who }, { assets }) => (who ? `<img class="character" data-character src="${fileUrl(path.join(assets, `${who.image}.png`))}" alt="" style="left:${who.left}px;bottom:${1350 - 726}px;width:${who.width}px">` : "");

function inner(card, { index, colors, look, ...place }) {
  const { evidence, label, end } = card;
  const head = end && evidence.env ? evidence.env : label;
  return `<div class="top"><div class="head" data-outer>${prop(String(index), "no")}${say(head)}</div><div class="room" data-room data-min="${MIN_EVIDENCE}">${DRAW[evidence.kind](evidence)}</div></div>
    ${LOOKS[look].edge(card, colors)}${character(card, place)}${say(card.title, "claim")}${say(card.body, "body")}${foot(end ?? evidence.env)}`;
}

export function evidenceCard(card, { colors, look, index, ...place }) {
  const isCover = Boolean(card.image || card.post_cover);
  const css = `:root { --ground: ${(isCover && colors.cover) || colors.base}; --mark: ${colors.alert}; } ${fontFace((card.letters ?? card.evidence)?.font)} ${isCover ? COVER : `${CSS} ${LOOKS[look].css}`}`;
  return page({ width: 1080, height: 1350, css, body: isCover ? cover(card, place) : inner(card, { index, colors, look, ...place }) });
}
