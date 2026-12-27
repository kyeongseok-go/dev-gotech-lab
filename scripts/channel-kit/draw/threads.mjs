/** 쓰레드: 넘기지 않아도 한 장으로 끝나는 비교표와 바로잡기. 목록에서 작게 보이므로 글자를 가장 크게 쓴다. */
import { namedLogo, page, say } from "./base.mjs";

const CSS = `
  body { background: #FFE14A; color: #111; padding: 56px 48px 0; }
  .head { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 32px; }
  .head > div { background: #fff; border-radius: 32px 32px 0 0; height: 214px; overflow: hidden; display: grid; place-items: center; align-content: center; gap: 12px; }
  .name { font-size: 50px; font-weight: 800; line-height: 1.2; }
  .marks.one { margin: -26px 0 -30px; }
  .marks { display: flex; align-items: center; gap: 22px; }
  .table { display: grid; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
  .label { grid-column: 1 / -1; background: #111; color: #FFE14A; text-align: center; font-size: 38px; font-weight: 700; padding: 7px 0 9px; }
  .cell { background: #fff; height: 122px; display: grid; place-items: center; text-align: center; font-size: 45px; font-weight: 800; line-height: 1.2; }
  .cell.differs { color: #1746FF; font-size: 60px; }
  .row:last-child .cell { border-radius: 0 0 32px 32px; }
  .foot { margin-top: 14px; font-size: 36px; font-weight: 600; text-align: center; }
  .myth { background: #fff; border-radius: 36px; margin-top: 24px; padding: 30px 40px 32px 34px; display: grid; grid-template-columns: 76px 1fr; gap: 20px 26px; }
  .myth svg { width: 76px; height: 76px; }
  .wrong { font-size: 44px; font-weight: 600; line-height: 1.3; color: #555; align-self: center; }
  .right { font-size: 52px; font-weight: 800; line-height: 1.26; align-self: center; }
`;
const side = ({ name, logos }) => `<div>${logos.length > 1 ? say(name, "name") : ""}<div class="marks ${logos.length > 1 ? "" : "one"}" ${logos.length > 1 ? 'style="flex-wrap:wrap;justify-content:center;gap:10px 26px;width:450px"' : ""}>${logos.map((n) => namedLogo(n, { openai: 130, freefall: 38, opensky: 58, deskdive: 46 }[n])).join("")}</div>${logos.length > 1 ? "" : say(name, "name")}</div>`;
const NO = '<svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="38" fill="#FF3B30"/><path d="M24 24l28 28M52 24L24 52" stroke="#fff" stroke-width="10" stroke-linecap="round"/></svg>';
const YES = '<svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="38" fill="#0A9B4A"/><path d="M21 39l12 13 23-26" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const compareSheet = (d) => page({ width: 1080, height: 1350, css: CSS, body: `${say(d.title, "fit")}
  <div class="head">${side(d.left)}${side(d.right)}</div>
  <div class="table">${d.rows.map((r, i) => `<div class="row">${say(r.label, "label")}${say(r.left, `cell ${i ? "" : "differs"}`)}${say(r.right, `cell ${i ? "" : "differs"}`)}</div>`).join("")}</div>${say(d.note, "foot")}` });

export const mythSheet = (d) => page({ width: 1080, height: 1350, css: CSS, body: `${say(d.title, "fit")}<div style="margin-top:44px">${d.rows.map((r) => `<div class="myth">${NO}${say(r.wrong, "wrong")}${YES}${say(r.right, "right")}</div>`).join("")}</div>` });
