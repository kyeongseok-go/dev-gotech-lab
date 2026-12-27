/** 네이버 블로그: 글 사이에서 바로 위 문단을 풀어 주는 가로 그림 세 장. */
import { cursor, page, prop, say } from "./base.mjs";

const SIZE = { width: 1080, height: 810 };
const CSS = `
  body { background: #ECEBFF; color: #1B1B4B; }
  .title { position: absolute; left: 60px; right: 60px; top: 52px; text-align: center; }
  .tag { position: absolute; font-size: 40px; font-weight: 800; white-space: nowrap; transform: translateX(-50%); }
  .win { position: absolute; background: #fff; border: 6px solid #1B1B4B; border-radius: 22px; overflow: hidden; }
  .bar { height: 34px; background: #1B1B4B; }
  .btn { display: inline-block; border-radius: 14px; background: #5B4BFF; color: #fff; font-weight: 800; font-size: 40px; padding: 14px 30px; }
  .over { position: absolute; inset: 0; }
`;
const win = (style, inner) => `<div class="win" style="${style}"><div class="bar"></div>${inner}</div>`;
const lines = (...w) => w.map((x) => `<div style="height:14px;border-radius:7px;background:#D3D1F5;margin-bottom:14px;width:${x}%"></div>`).join("");
const at = (line, x, y, color = "inherit") => say(line, "tag", `left:${x}px;top:${y}px;color:${color}`);
const HEADS = `<defs><marker id="v" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.4" markerHeight="4.4" orient="auto"><path d="M1 1l7 4-7 4" fill="none" stroke="#5B4BFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></marker><marker id="o" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.4" markerHeight="4.4" orient="auto"><path d="M1 1l7 4-7 4" fill="none" stroke="#E4560A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>`;
const arrow = (d, kind) => `<path d="${d}" fill="none" stroke="${kind === "v" ? "#5B4BFF" : "#E4560A"}" stroke-width="12" stroke-linecap="round" marker-end="url(#${kind})"/>`;

const node = (x, radius, color, icon, name) => `<div style="position:absolute;left:${x}px;top:340px;width:220px;height:220px;border-radius:${radius}px;background:${color};color:#fff;display:grid;place-items:center;align-content:center;gap:8px">${icon}${say(name, "", "font-size:42px;font-weight:800;line-height:1.2")}</div>`;
const POINTER = '<svg viewBox="0 0 64 92" width="66"><path d="M3 3v70l17-16 11 27 14-6-11-26h24z" fill="#fff"/></svg>';
const SPARK = '<svg viewBox="25 25 180 180" width="96"><path d="M115 30c11 55 30 74 85 85-55 11-74 30-85 85-11-55-30-74-85-85 55-11 74-30 85-85z" fill="#fff"/></svg>';

function n1({ title, labels: l }) {
  return `${say(title, "fit title", "--max:84")}
    ${win("left:50px;top:335px;width:300px;height:230px", `<div style="padding:26px">${lines(90, 70)}${prop("답장", "btn")}</div>`)}${cursor(64, "left:180px;top:505px")}
    ${node(478, 52, "#1B1B4B", POINTER, l.app)}${node(812, 110, "#5B4BFF", SPARK, l.model)}
    <svg class="over" width="1080" height="810">${HEADS}${arrow("M604 326C664 236 846 236 906 320", "v")}${arrow("M906 578C846 668 664 668 604 584", "o")}${arrow("M462 450H376", "o")}</svg>
    ${at(l.send, 755, 192, "#4536E0")}${at(l.back, 755, 664, "#B84300")}${at(l.click, 418, 366, "#B84300")}${at(l.screen, 200, 590)}`;
}

function n2({ title, popup, photo, video, note }) {
  const pic = (x) => win(`left:${x}px;top:242px;width:210px;height:150px`, `<div style="padding:22px">${lines(90, 70, 80)}</div>`);
  const word = (color) => say(popup, "", `color:${color};font-size:36px;font-weight:800;white-space:nowrap`);
  const missed = `<div style="position:absolute;left:556px;top:262px;width:224px;height:110px;border:6px dashed #E4560A;border-radius:18px;display:grid;place-items:center">${word("#B84300")}</div>`;
  const film = Array.from({ length: 4 }, (_, i) => `<div style="position:absolute;left:${10 + i * 241}px;top:34px;width:229px;height:122px;background:#fff;border-radius:8px;display:grid;align-items:center;padding:0 ${i === 2 ? 8 : 22}px">${i === 2 ? `<div style="height:96px;border-radius:12px;background:#C64A05;display:grid;place-items:center">${word("#fff")}</div>` : `<div style="padding-top:14px">${lines(90, 70, 80)}</div>`}</div>`).join("");
  const holes = Array.from({ length: 20 }, (_, i) => `<rect x="${i * 49 + 12}" y="9" width="22" height="16" rx="4" fill="#ECEBFF"/><rect x="${i * 49 + 12}" y="165" width="22" height="16" rx="4" fill="#ECEBFF"/>`).join("");
  const head = (line, y) => say(line, "", `position:absolute;left:54px;top:${y}px;font-size:42px;font-weight:800`);
  return `${say(title, "fit title", "--max:84")}${head(photo, 172)}${pic(54)}${pic(305)}${pic(816)}${missed}
    ${head(video, 436)}<div style="position:absolute;left:54px;top:506px;width:972px;height:190px;background:#1B1B4B;border-radius:16px;overflow:hidden"><svg class="over" width="972" height="190">${holes}</svg>${film}</div>
    ${say(note, "", "position:absolute;left:54px;top:708px;font-size:36px;font-weight:600")}`;
}

function n3({ title, left, right }) {
  const site = (x, name, color) => win(`left:${x}px;top:190px;width:440px;height:230px`, `<div style="padding:28px 32px">${lines(92, 64)}${prop(name, "btn", `background:${color};margin-top:8px`)}</div>`);
  return `${say(title, "fit title", "--max:84")}${site(60, "파일 보내기", "#5B4BFF")}${site(580, "계속", "#5B4BFF")}
    <svg class="over" width="1080" height="810">${HEADS}${arrow("M280 432V470", "v")}${arrow("M800 432V470", "o")}</svg>
    ${win("left:60px;top:492px;width:440px;height:160px;border-color:#5B4BFF", `<div style="padding:10px 18px;text-align:center">${prop("파일을 보낼까요?", "", "font-size:40px;font-weight:800;display:block")}<div style="height:8px"></div><svg width="150" height="36"><rect width="66" height="36" rx="10" fill="#D3D1F5"/><rect x="82" width="66" height="36" rx="10" fill="#5B4BFF"/></svg></div>`)}
    <div style="position:absolute;left:580px;top:492px;width:440px;height:160px;border:6px dashed #E4560A;border-radius:22px;display:grid;place-items:center"><svg width="230" height="110" viewBox="0 0 230 110"><path d="M10 6h48l24 24v72H10z" fill="#fff" stroke="#E4560A" stroke-width="8" stroke-linejoin="round"/><path d="M110 56h96m-26-26l28 26-28 26" fill="none" stroke="#E4560A" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    ${say(left, "tag", "left:280px;top:668px;color:#4536E0;font-size:38px")}${say(right, "tag", "left:800px;top:668px;text-align:center;line-height:1.25;color:#B84300;font-size:38px")}`;
}

const DRAW = { n1, n2, n3 };
export const naverFigure = (name, data) => page({ ...SIZE, css: CSS, body: DRAW[name](data) });
export const NAVER_SIZE = SIZE;
