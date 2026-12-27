/** 인스타그램 가안: 카드마다 다른 색 바탕에 3D 그림 한 장. 큰 제목이 위, 그림이 아래에 온다. */
import path from "node:path";
import { fileUrl, logo, namedLogo, page, say } from "./base.mjs";

const CSS = `
  .art { position: absolute; inset: 0; width: 1080px; height: 1350px; object-fit: cover; }
  .top { position: absolute; left: 76px; right: 76px; top: 92px; }
  .cover .top { top: 138px; }
  .body { margin-top: 30px; font-size: 46px; font-weight: 600; line-height: 1.42; }
  .note { margin-top: 18px; font-size: 38px; font-weight: 500; line-height: 1.42; }
  .logos { display: inline-flex; align-items: center; gap: 34px; margin-top: 34px; padding: 0 36px 0 22px; height: 96px; border-radius: 28px; background: #fff; }
  .loop { position: absolute; left: 60px; right: 60px; top: 378px; display: grid; grid-template-columns: 1fr 1fr; gap: 26px 20px; justify-items: center; }
  .loop .pic { width: 430px; height: 370px; background-size: 860px 860px; background-position: var(--at); }
  .loop p { text-align: center; font-size: 50px; font-weight: 800; line-height: 1.2; }
  .keys { margin-top: 44px; display: grid; gap: 26px; }
  .keys div { display: flex; align-items: baseline; gap: 26px; }
  .keys .how { font-size: 60px; font-weight: 800; flex: none; }
  .keys .who { font-size: 40px; font-weight: 600; }
  .key { position: absolute; left: 130px; top: 812px; font-size: 150px; line-height: 1.2; font-weight: 800; color: #1a1a2e; }
  .end { display: inline-block; margin-top: 34px; padding: 12px 30px 14px; border-radius: 20px; background: #04211C; color: #fff; font-size: 38px; font-weight: 700; }
`;
const QUARTERS = ["0px -26px", "-430px -26px", "0px -456px", "-430px -456px"];

function loopCard(card, art) {
  const cells = card.labels.map((label, i) => `<div><div class="pic" style="background-image:url('${art}');--at:${QUARTERS[i]}"></div>${say(label)}</div>`);
  return `<div class="top">${say(card.title, "fit")}</div><div class="loop">${cells.join("")}</div>`;
}

const keys = (rows) => `<div class="keys">${rows.map((k) => `<div>${say(k.label, "how")}${say(k.who, "who")}</div>`).join("")}</div>`;

function plainCard(card, art) {
  return `<img class="art" src="${art}" alt=""><div class="top">${say(card.title, "fit")}
    ${card.body ? say(card.body, "body") : ""}${card.note ? say(card.note, "note") : ""}${card.keys ? keys(card.keys) : ""}
    ${card.logos ? `<div class="logos">${logo("openai", 78)}${logo("freefall", 34)}${namedLogo("opensky", 54)}${logo("deskdive", 42)}</div>` : ""}${card.end ? say(card.end, "end") : ""}</div>${card.key ? say(card.key, "key") : ""}`;
}

export function sceneCard(card, { assets }) {
  const art = fileUrl(path.join(assets, `${card.image}.png`));
  return page({ width: 1080, height: 1350, css: `${CSS} body { background: ${card.ground}; color: ${card.ink}; }`, body: `<div class="${card.logos ? "cover" : ""}">${card.labels ? loopCard(card, art) : plainCard(card, art)}</div>` });
}
