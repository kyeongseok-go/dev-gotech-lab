/** 인스타그램 나안: 메일 앱 한 화면에서 클릭 한 번이 지나가는 길. 아래 숫자판이 지금 몇 번째 단계인지 알려 준다. */
import { cursor, logo, page, prop, say } from "./base.mjs";

const STEPS = 9;
const WIDTH = 1080;
/** 뛰어내리듯 카드를 넘길수록 하늘이 밝아진다. 흰 글씨가 읽히는 만큼만 밝힌다 */
const SKIES = ["#0B1A5E", "#0D2272", "#0F2C88", "#10369D", "#1141B2", "#114CC4", "#1157D2", "#1163DE"];

/** 앱 창의 머리 */
export const WINDOW_BAR = `
  .bar { height: 58px; background: #E8EAF2; display: flex; align-items: center; gap: 13px; padding: 0 24px; }
  .bar i { width: 20px; height: 20px; border-radius: 50%; }
`;

const CSS = `${WINDOW_BAR}
  body { color: #fff; }
  .sky { position: absolute; inset: 0; background: linear-gradient(var(--sky) 45%, #7CC4FF 135%); overflow: hidden; }
  .top { position: absolute; left: 76px; right: 76px; top: 138px; }
  .body { margin-top: 26px; font-size: 43px; font-weight: 600; line-height: 1.42; }
  .end { margin-top: 22px; font-size: 38px; font-weight: 700; color: #FFE45C; }
  .stage { position: absolute; left: 0; top: 560px; width: 1080px; height: 620px; }
  .win { position: absolute; border-radius: 26px; background: #fff; color: #14172b; box-shadow: 0 30px 70px #0007; overflow: hidden; }
  .mail { padding: 34px 44px; }
  .from { display: flex; align-items: center; gap: 22px; }
  .face { width: 78px; height: 78px; border-radius: 50%; background: #FF8FA3; display: grid; place-items: center; font-size: 38px; font-weight: 800; color: #fff; }
  .subject { font-size: 42px; font-weight: 800; display: block; }
  .rows { margin: 28px 0 32px; display: grid; gap: 17px; }
  .rows b { height: 18px; border-radius: 9px; background: #DDE1EC; }
  .btn { display: inline-block; padding: 20px 46px; border-radius: 18px; background: #1B6BFF; color: #fff; font-size: 44px; font-weight: 800; margin-right: 14px; }
  .btn.quiet { background: #E8EAF2; color: #4b5068; }
  .talk { position: absolute; padding: 22px 38px; border-radius: 36px; background: #FFE45C; color: #14172b; font-size: 46px; font-weight: 800; white-space: nowrap; }
  .meter { position: absolute; left: 76px; right: 76px; top: 1216px; display: flex; justify-content: space-between; }
  .meter span { width: 72px; height: 72px; border-radius: 50%; display: grid; place-items: center; font-size: 38px; font-weight: 800; background: #ffffff30; color: #fff; }
  .meter .past { background: #ffffff; color: #1141B2; }
  .meter .now { background: #FFE45C; color: #14172b; box-shadow: 0 0 0 8px #FFE45C55; }
  .over { position: absolute; left: 0; top: 0; overflow: visible; }
`;

/** 여덟 장이 한 장의 하늘로 이어지게, 넓은 그림을 카드마다 한 칸씩 밀어서 보여 준다 */
export function sky(index) {
  const puff = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".16"><circle cx="0" cy="0" r="70"/><circle cx="85" cy="-35" r="95"/><circle cx="190" cy="0" r="75"/><rect x="-70" y="0" width="335" height="72" rx="36"/></g>`;
  const clouds = Array.from({ length: 13 }, (_, i) => puff(260 + i * 700, [700, 1130, 860][i % 3], 1.1 + (i % 4) * 0.25)).join("");
  return `<div class="sky" style="--sky:${SKIES[index]}"><svg width="${WIDTH * 8}" height="1350" style="position:absolute;left:${-index * WIDTH}px;top:0">${clouds}</svg></div>`;
}

function meter(steps, isWhole) {
  const last = Math.max(0, ...steps);
  const state = (n) => (steps.includes(n) ? "now" : n < last || isWhole ? "past" : "");
  return `<div class="meter">${Array.from({ length: STEPS }, (_, i) => prop(String(i + 1), state(i + 1))).join("")}</div>`;
}

const win = (style, inner) => `<div class="win" style="${style}"><div class="bar"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i></div>${inner}</div>`;
const rows = (...widths) => `<div class="rows">${widths.map((w) => `<b style="width:${w}%"></b>`).join("")}</div>`;
const mail = (after = "") => `<div class="mail"><div class="from"><span class="face">${prop("민")}</span>${prop("회의 시간을 바꿀 수 있을까요?", "subject")}</div>${rows(96, 88, 60)}${prop("답장", "btn")} ${prop("전달", "btn quiet")}${after}</div>`;
/** 작은 화면 사진. 같은 메일 화면을 줄여서 보여 준다 */
const shot = (style, scale, inner = mail(), height = 500) => `<div style="position:absolute;${style};padding:18px 18px 18px;background:#fff;border-radius:14px;box-shadow:0 24px 50px #0006"><div style="width:${820 * scale}px;height:${height * scale}px;overflow:hidden;border-radius:8px;background:#F4F6FB"><div style="width:820px;transform:scale(${scale});transform-origin:0 0;color:#14172b">${inner}</div></div></div>`;

const login = (isMasked) => `<div class="mail" style="padding:40px 44px">${prop("로그인", "subject")}
  <div style="margin-top:26px;height:92px;border:4px solid #CBD1E1;border-radius:18px;padding:20px 28px;font-size:40px;font-weight:600">${prop("minji")}</div>
  <div style="margin-top:22px;height:92px;border:4px solid ${isMasked ? "#0b0b12" : "#1B6BFF"};border-radius:18px;padding:20px 28px;font-size:40px;font-weight:600;background:${isMasked ? "#0b0b12" : "#fff"}">${isMasked ? "" : prop("p4ssw0rd!")}</div></div>`;

const SCENES = {
  ask: (card) => `${say(card.say, "talk", "right:76px;top:14px;border-bottom-right-radius:8px")}
    ${win("left:76px;top:128px;width:928px;height:430px", mail())}${cursor(118, "left:236px;top:478px")}`,
  capture: () => {
    const corner = (x, y, turn) => `<path d="M0 90V0H90" transform="translate(${x} ${y}) rotate(${turn})" fill="none" stroke="#FFE45C" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `${win("left:130px;top:60px;width:820px;height:480px", mail())}
      <svg class="over" width="1080" height="620">${corner(76, 14, 0)}${corner(1004, 14, 90)}${corner(1004, 590, 180)}${corner(76, 590, 270)}</svg>
      <div style="position:absolute;right:150px;top:420px;width:150px;height:150px;border-radius:50%;background:#fff;border:16px solid #FFE45C;box-shadow:0 0 0 10px #14172b, 0 20px 40px #0006"></div>`;
  },
  trim: () => `${win("left:56px;top:20px;width:510px;height:410px", login(false))}
    <svg class="over" width="1080" height="620"><path d="M330 470C400 580 620 590 742 520" fill="none" stroke="#FFE45C" stroke-width="16" stroke-linecap="round"/><path d="M694 512l50 6-12 50" fill="none" stroke="#FFE45C" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/></svg>
    ${shot("left:596px;top:120px;transform:rotate(3deg)", 0.46, `<div style="width:820px;padding:20px 60px">${login(true)}</div>`)}`,
  suggest: (card) => `${shot("left:56px;top:50px;transform:rotate(-3deg)", 0.72, mail(), 420)}
    <svg class="over" width="1080" height="620"><circle cx="178" cy="330" r="86" fill="none" stroke="#FF2E63" stroke-width="16"/><path d="M196 432C250 560 480 580 640 536" fill="none" stroke="#FF2E63" stroke-width="12" stroke-dasharray="4 26" stroke-linecap="round"/></svg>
    <svg style="position:absolute;left:776px;top:50px" width="210" height="210" viewBox="0 0 230 230"><rect x="8" y="8" width="214" height="214" rx="62" fill="#14172b" stroke="#fff" stroke-width="10"/><path d="M115 50c8 42 23 57 65 65-42 8-57 23-65 65-8-42-23-57-65-65 42-8 57-23 65-65z" fill="#FFE45C"/></svg>
    ${prop("AI 모델", "", "position:absolute;left:781px;width:200px;text-align:center;top:272px;font-size:44px;font-weight:800")}
    ${say(card.say, "talk", "left:664px;top:466px;border-top-right-radius:8px;background:#FF2E63;color:#fff")}`,
  approve: (card) => `${win("left:130px;top:10px;width:820px;height:352px", `<div style="padding:40px 48px;text-align:center">${prop("이 메일을 보낼까요?", "subject", "font-size:54px;margin-bottom:46px")}${prop("거절", "btn quiet", "padding:24px 90px")} ${prop("허락", "btn", "padding:24px 90px")}</div>`)}
    <div style="position:absolute;left:130px;top:396px;width:820px;display:grid;grid-template-columns:1fr 1fr;gap:28px">${card.waits.map((w) => `<div style="background:#fff;color:#14172b;border-radius:26px;padding:26px 30px;height:176px"><div style="height:58px;display:flex;align-items:center;gap:16px">${logo(w.logo, w.logo === "opensky" ? 56 : 46)}${w.who ? say(w.who, "", "font-size:40px;font-weight:800") : ""}</div>${say(w.time, "", "margin-top:14px;font-size:46px;font-weight:800")}</div>`).join("")}</div>`,
  click: () => {
    const rays = [-150, -120, -90, -60, -30].map((a) => `<path d="M${540 + Math.cos((a * Math.PI) / 180) * 430} ${330 + Math.sin((a * Math.PI) / 180) * 215}L${540 + Math.cos((a * Math.PI) / 180) * 520} ${330 + Math.sin((a * Math.PI) / 180) * 290}" stroke="#FFE45C" stroke-width="20" stroke-linecap="round"/>`).join("");
    return `<svg class="over" width="1080" height="620">${rays}</svg><div style="position:absolute;left:190px;top:180px;width:700px;height:300px;border-radius:70px;background:#1B6BFF;border:14px solid #fff;box-shadow:inset 0 22px 0 #0D4BC4, 0 30px 60px #0006;display:grid;place-items:center">${prop("답장", "", "font-size:150px;font-weight:800")}</div>${cursor(230, "left:640px;top:330px")}`;
  },
  check: (card) => `${win("left:130px;top:0;width:820px;height:400px", `<div class="mail">${prop("답장 쓰는 중", "subject")}${rows(92, 70, 84, 40)}</div>`)}
    ${win("left:400px;top:190px;width:480px;height:270px;box-shadow:0 0 0 10px #FF2E63, 0 30px 60px #0007", `<div style="padding:30px;text-align:center">${prop("저장할까요?", "subject", "margin-bottom:24px")}${prop("저장", "btn", "padding:14px 44px;font-size:38px")}</div>`)}
    <svg class="over" width="1080" height="620"><path d="M968 640C960 480 226 470 222 632" fill="none" stroke="#FFE45C" stroke-width="14" stroke-linecap="round" stroke-dasharray="2 27"/><path d="M196 602l26 34 30-30" fill="none" stroke="#FFE45C" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></svg>
    ${say(card.say, "talk", "left:370px;top:530px;padding:12px 32px;font-size:42px")}`,
  video: () => {
    const frame = (x, i) => `<div style="position:absolute;left:${x}px;top:64px;width:300px;height:250px;overflow:hidden;border-radius:12px;background:#F4F6FB"><div style="width:820px;transform:scale(.366);transform-origin:0 0;color:#14172b">${mail()}</div>${cursor(52, `left:${200 - i * 46}px;top:${70 + i * 32}px`)}</div>`;
    const holes = Array.from({ length: 24 }, (_, i) => `<rect x="${i * 52 + 10}" y="18" width="28" height="28" rx="6" fill="#fff"/><rect x="${i * 52 + 10}" y="332" width="28" height="28" rx="6" fill="#fff"/>`).join("");
    return `<div style="position:absolute;left:-40px;top:92px;width:1160px;height:378px;background:#0b0b12;transform:rotate(-4deg);box-shadow:0 30px 60px #0006"><svg class="over" width="1160" height="378">${holes}</svg>${[-120, 190, 500, 810, 1120].map(frame).join("")}</div>
      <div style="position:absolute;left:76px;top:538px;background:#fff;border-radius:24px;padding:0 6px">${logo("openai", 96)}</div>`;
  },
};

export function screenCard(card, { index }) {
  const isEdge = !card.steps.length;
  return page({ width: 1080, height: 1350, css: CSS, body: `${sky(index)}<div class="top">${say(card.title, "fit")}${say(card.body, "body")}${card.end ? say(card.end, "end") : ""}</div>
    <div class="stage">${SCENES[card.scene](card)}</div>${meter(card.steps, isEdge)}` });
}
