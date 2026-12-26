/** 모든 그림이 함께 쓰는 바탕. 화면에 나오는 글은 say(근거 있는 줄)나 prop(그림 속 예시 글자)으로만 넣는다. */
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const LOGOS = path.join(ROOT, "public/images/blog/skydive");
const FILES = { openai: ["openai-light.svg", 1212 / 542], freefall: ["freefall-light.webp", 480 / 108], opensky: ["opensky.svg", 1], deskdive: ["deskdive-light.webp", 480 / 126] };

export const esc = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const broken = (text) => esc(text).replace(/\n/g, "<br>");

/** 근거가 있는 줄 */
export const say = (line, cls = "", style = "") => `<p data-line class="${cls}" style="${style}">${broken(line.text)}</p>`;
/** 화면 예시처럼 그림의 일부인 글자. 사실을 말하지 않는다 */
export const prop = (text, cls = "", style = "") => `<span data-prop class="${cls}" style="${style}">${esc(text)}</span>`;

/** 저장소에 출처와 함께 있는 로고만 쓴다. 색과 비율은 바꾸지 않는다 */
export function logo(name, height) {
  const [file, ratio] = FILES[name];
  return `<img src="${pathToFileURL(path.join(LOGOS, file))}" alt="" style="height:${height}px;width:${Math.round(height * ratio)}px;display:block">`;
}

/** 로고가 아이콘뿐인 Opensky 는 이름을 함께 적는다 */
export const namedLogo = (name, height) => (name === "opensky" ? `<span style="display:flex;align-items:center;gap:12px">${logo(name, height)}${prop("Opensky", "", "font-size:36px;font-weight:800;color:#111")}</span>` : logo(name, height));

export const fileUrl = (file) => pathToFileURL(file).href;

/** 마우스 화살표. 끝점이 왼쪽 위(0,0)에 온다 */
export const cursor = (size, style = "") =>
  `<svg viewBox="0 0 64 92" width="${size}" height="${size * 1.4375}" style="position:absolute;overflow:visible;filter:drop-shadow(0 ${size / 16}px ${size / 12}px #0005);${style}"><path d="M3 3v70l17-16 11 27 14-6-11-26h24z" fill="#0b0b12" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>`;

export const page = ({ width, height, css, body }) => `<!doctype html><html lang="ko"><meta charset="utf-8">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: ${width}px; height: ${height}px; overflow: hidden; position: relative; font-family: "Pretendard Variable"; word-break: keep-all; overflow-wrap: anywhere; letter-spacing: -0.02em; -webkit-font-smoothing: antialiased; }
  .fit { white-space: nowrap; line-height: 1.16; font-weight: 800; letter-spacing: -0.035em; }
  ${css}
</style><body>${body}</body></html>`;
