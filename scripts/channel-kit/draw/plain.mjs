/** 그림 없이 글자만으로 만드는 카드. 자동으로 만든 초안은 모두 이것으로 그린다. 문장이 길어도 크기를 맞추지 않고 칸을 늘린다. */
import { page, prop, say } from "./base.mjs";
import { sky, WINDOW_BAR } from "./screen.mjs";

const TALL = { width: 1080, height: 1350 };
const WIDE = { width: 1080, height: 810 };
/** 가안의 바탕과 글자색. 그림이 있는 카드(scene.mjs)와 같은 색을 돌려 쓴다 */
const GROUNDS = [["#5B39F2", "#FFFFFF"], ["#AEF13C", "#14210A"], ["#FEC021", "#241A00"], ["#2AA7FD", "#04162B"], ["#FD5647", "#2A0400"], ["#21095D", "#FFFFFF"], ["#0CD5B1", "#04211C"]];
const CARD = `
  .card { position: absolute; left: 76px; right: 76px; top: 140px; bottom: 140px; display: flex; flex-direction: column; justify-content: space-between; gap: 40px; }
  .body { font-size: 54px; font-weight: 700; line-height: 1.36; } .big .body { font-size: 68px; font-weight: 800; line-height: 1.3; }
  .note { margin-top: 30px; padding-top: 28px; font-size: 42px; font-weight: 600; line-height: 1.42; }
  .end { margin-top: 30px; font-size: 38px; font-weight: 700; }
`;
const parts = ({ body, note, end }) => `${say(body, "body")}${note ? say(note, "note") : ""}${end ? say(end, "end") : ""}`;

/** 가안: 색 바탕의 큰 제목과, 아래에 놓인 흰 쪽지 */
export function plainScene(card, { index }) {
  const [ground, ink] = GROUNDS[index % GROUNDS.length];
  const css = `${CARD} body { background: ${ground}; color: ${ink}; }
    .paper { background: #fff; color: #14172b; border-radius: 44px; padding: 56px 54px 58px; } .note { border-top: 5px solid #14172b1f; } .end { color: #4527C9; }`;
  return page({ ...TALL, css, body: `<div class="card ${card.size}">${say(card.title, "fit")}<div class="paper">${parts(card)}</div></div>` });
}

/** 나안: 하늘 위의 앱 창 하나. 아래 점은 몇 번째 장인지 알려 준다 */
export function plainScreen(card, { index, count }) {
  const css = `${CARD} body { color: #fff; } .sky { position: absolute; inset: 0; background: linear-gradient(var(--sky) 45%, #7CC4FF 135%); overflow: hidden; }
    .win { background: #fff; color: #14172b; border-radius: 30px; overflow: hidden; box-shadow: 0 30px 70px #0007; } ${WINDOW_BAR}
    .in { padding: 50px 54px 58px; } .note { border-top: 5px solid #14172b1f; } .end { color: #1141B2; }
    .dots { display: flex; gap: 18px; } .dots i { height: 16px; flex: 1; border-radius: 8px; background: #ffffff45; } .dots .on { background: #FFE45C; }`;
  const dots = Array.from({ length: count }, (_, i) => `<i class="${i <= index ? "on" : ""}"></i>`).join("");
  return page({ ...TALL, css, body: `${sky(index)}<div class="card ${card.size}">${say(card.title, "fit")}<div><div class="win"><div class="bar"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i></div><div class="in">${parts(card)}</div></div><div class="dots" style="margin-top:44px">${dots}</div></div></div>` });
}

/** 한 칸이라도 두 줄이 되면 모든 칸의 글자를 함께 줄여 크기를 맞춘다 */
const tight = (lines, max) => (lines.some((l) => l.text.length > max) ? "tight" : "");

/** 쓰레드: 한 장으로 끝나는 정리표 */
export const plainSheet = ({ title, rows }) => page({
  ...TALL,
  css: `body { background: #FFE14A; color: #111; } .sheet { position: absolute; inset: 60px 52px; display: flex; flex-direction: column; gap: 40px; } .rows { flex: 1; display: grid; gap: 22px; grid-auto-rows: 1fr; }
    .row { background: #fff; border-radius: 32px; overflow: hidden; display: flex; flex-direction: column; } .label { background: #111; color: #FFE14A; font-size: 40px; font-weight: 700; padding: 10px 36px 12px; } .text { margin: auto 0; padding: 14px 36px; font-size: 54px; font-weight: 800; line-height: 1.26; } .tight .text { font-size: 44px; }`,
  body: `<div class="sheet ${tight(rows.map((r) => r.text), 18)}">${say(title, "fit")}<div class="rows">${rows.map((r) => `<div class="row">${say(r.label, "label")}${say(r.text, "text")}</div>`).join("")}</div></div>`,
});

/** 네이버: 바로 위 소제목을 두세 줄로 정리한 가로 그림 */
export const plainFigure = ({ title, points }) => page({
  ...WIDE,
  css: `body { background: #ECEBFF; color: #1B1B4B; } .fig { position: absolute; inset: 52px 60px; display: flex; flex-direction: column; justify-content: center; gap: 38px; } .list { display: grid; gap: 22px; }
    .point { display: flex; align-items: center; gap: 28px; background: #fff; border: 6px solid #1B1B4B; border-radius: 26px; padding: 24px 32px; } .num { flex: none; width: 64px; height: 64px; border-radius: 50%; background: #5B4BFF; color: #fff; display: grid; place-items: center; font-size: 38px; font-weight: 800; } .what { font-size: 46px; font-weight: 700; line-height: 1.28; } .tight .point { padding: 17px 28px; } .tight .what { font-size: 40px; }`,
  body: `<div class="fig ${tight(points, 18)}">${say(title, "fit", `--max:${tight(points, 18) ? 60 : 72}`)}<div class="list">${points.map((p, i) => `<div class="point">${prop(String(i + 1), "num")}${say(p, "what")}</div>`).join("")}</div></div>`,
});
