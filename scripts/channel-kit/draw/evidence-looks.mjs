/** 증거 카드의 바탕과 재료. 글마다 주제에서 가져온다. 자리와 글자 크기는 ./evidence.mjs 가 정하고 여기서는 겉모습만 정한다. */

const EDGE = { top: 712, height: 44 };

/** 0~1080 에서 물감이 묻은 구간. 장을 넘기면 밧줄이 물들었다가 다시 깨끗해진다 */
const STAINS = { none: [0, 0], start: [940, 1080], full: [-40, 1080], end: [-40, 330] };

/** 두 갈래로 꼰 밧줄. 화면 밖까지 이어 다음 장과 만난다 */
function rope({ stain = "none" }, { alert }) {
  const [from, to] = STAINS[stain];
  const strand = 27;
  const count = 1080 / strand;
  const strands = Array.from({ length: count + 2 }, (_, i) => {
    const x = (i - 1) * strand;
    const isPainted = x >= from && x < to;
    return `<g transform="translate(${x} ${EDGE.top})"><path d="M2 37C8 47 24 43 34 31L49 11C43-1 27 1 17 13z" fill="${isPainted ? alert : "#F7F5EC"}" stroke="${isPainted ? "#8E1B17" : "#A9B0A2"}" stroke-width="3"/><path d="M13 32L37 9" stroke="#fff" stroke-opacity="${isPainted ? 0.35 : 0.9}" stroke-width="5" stroke-linecap="round"/></g>`;
  });
  const drips = [70, 214, 322, 560, 742, 905, 1012].filter((x) => x > Math.max(0, from) + 30 && x < to - 20).map((x, i) => `<path d="M${x - 11} ${EDGE.top + 34}v${8 + ((i * 17) % 18)}a11 11 0 0 0 22 0v-${8 + ((i * 17) % 18)}z" fill="${alert}"/>`);
  return `<svg class="edge" width="1080" height="1350" viewBox="0 0 1080 1350"><rect y="${EDGE.top + 40}" width="1080" height="12" fill="#000" opacity=".16"/>${drips.join("")}${strands.join("")}</svg>`;
}

/** 쇠 조판틀에 세운 활자 줄. 넓이가 다른 납 활자를 이어 놓고 물든 것만 붉게 칠한다 */
function slugs({ inked = [] }, { alert }) {
  const widths = [64, 46, 72, 38, 58, 80, 44, 66, 52, 74, 40, 60, 70, 48, 62, 56, 68, 50, 42];
  const { items } = widths.reduce(({ x, items: done }, width, i) => ({ x: x + width, items: [...done, { x, width, isInked: inked.includes(i) }] }), { x: -14, items: [] });
  const body = items.map(({ x, width, isInked }) => `<rect x="${x}" y="${EDGE.top}" width="${width - 3}" height="${EDGE.height}" fill="${isInked ? alert : "url(#lead)"}"/><rect x="${x + 5}" y="${EDGE.top}" width="${width - 13}" height="7" fill="#fff" opacity="${isInked ? 0.3 : 0.55}"/><rect x="${x}" y="${EDGE.top + 27}" width="${width - 3}" height="4" fill="#000" opacity=".22"/>`);
  return `<svg class="edge" width="1080" height="1350" viewBox="0 0 1080 1350"><defs><linearGradient id="lead" x2="0" y2="1"><stop stop-color="#C9CED6"/><stop offset="1" stop-color="#8D96A3"/></linearGradient></defs><rect y="${EDGE.top - 4}" width="1080" height="${EDGE.height + 4}" fill="#3B4250"/>${body.join("")}<rect y="${EDGE.top + EDGE.height}" width="1080" height="14" fill="#5B6473"/><rect y="${EDGE.top + EDGE.height + 14}" width="1080" height="10" fill="#000" opacity=".18"/></svg>`;
}

/** 흰 상자를 이어 놓은 막대. 길이는 값에서 나온다 */
const parcel = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="104" height="92"><rect width="96" height="92" rx="8" fill="#F5F3EB"/><path d="M0 34h96v18H0z" fill="#D5CFBC"/><rect x="62" y="62" width="24" height="18" rx="3" fill="#B9C6BB"/></svg>');
const slug = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="92"><rect width="45" height="92" fill="#9AA3B0"/><rect x="5" width="35" height="12" fill="#D8DCE3"/><rect y="66" width="45" height="6" fill="#6E7786"/></svg>');

const PARCEL = `
  .top { background: #0E241A; color: #EAF3EC; }
  .top::before { content: ""; position: absolute; inset: 0 0 auto; height: 134px; background: #17392A; }
  .no { border-radius: 12px; background: #F5F3EB; color: #0E241A; }
  .res { color: #9FD9B6; }
  .screen .hot { width: fit-content; margin: 12px 0 0 -26px; padding: 10px 40px 14px 26px; background: var(--mark); color: #fff; border-radius: 30px 14px 38px 10px / 22px 34px 12px 40px; }
  .screen .clean { background: #F5F3EB; color: #0E241A; }
  .file { padding: 6px 24px 8px; border-radius: 12px; background: #F5F3EB; color: #0E241A; }
  .bar i { background: url("data:image/svg+xml,${parcel}") 0 0 / 104px 92px; } .bar:not(.hot) i { opacity: .5; }
`;

const TYPE = `
  .top { background: #F7F1E3; color: #1B2233; }
  .top::before { content: ""; position: absolute; left: 72px; right: 72px; top: 134px; border-top: 3px solid #1B2233; }
  .top::after { content: ""; position: absolute; left: 72px; right: 72px; top: 140px; border-top: 1px solid #1B2233; }
  .no { border-radius: 4px; background: #1B2233; color: #F7F1E3; }
  .type div + div, .step + .step { border-top: 2px dashed #B9AE95; }
  .type div.narrow { border: 3px solid #1B2233; }
  .bar i { background: url("data:image/svg+xml,${slug}") 0 0 / 48px 92px; } .bar.hot i { background-image: none; background: repeating-linear-gradient(90deg, var(--mark) 0 45px, transparent 45px 48px); } .bar.hot .value, .count .some:not(.zero) { color: var(--mark); }
  .count i { background: linear-gradient(#D8DCE3 0 9px, #9AA3B0 9px 40px, #6E7786 40px 44px, #9AA3B0 44px); } .count i.is { background: linear-gradient(#E98A7C 0 9px, var(--mark) 9px 40px, #7F160F 40px 44px, var(--mark) 44px); }
  .num { border: 6px solid var(--mark); color: var(--mark); }
`;

export const LOOKS = { parcel: { css: PARCEL, edge: rope }, type: { css: TYPE, edge: slugs } };
