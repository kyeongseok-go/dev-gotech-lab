/** 네이버 블로그에 사람이 붙여 넣을 글. 편집기가 버리는 꾸밈은 쓰지 않고 제목과 문단, 굵은 글씨만 남긴다. */
import { esc } from "./draw/base.mjs";
import { prose } from "./story.mjs";

const number = (i) => `${String(i + 1).padStart(2, "0")}.jpg`;

/** 붙여 넣는 차례대로 나눈 조각. 글과 그림이 번갈아 온다 */
export function naverParts(naver, url) {
  const text = (id, paragraphs, extra = {}) => ({ kind: "text", id, paragraphs, ...extra });
  return [
    text("첫머리", naver.intro.length ? [naver.intro] : [], { link: { ...naver.link_top, url } }),
    ...naver.sections.flatMap((s, i) => [{ kind: "heading-image", id: `그림 ${i + 1}`, file: number(i), alt: s.alt.text, heading: s.heading.text }, text(`본문 ${i + 1}`, s.text)]),
    text("마무리", [...naver.start.text], { heading: naver.start.heading.text, link: { ...naver.link_end, url }, after: naver.end }),
  ];
}

const paragraph = (inner) => `<p>${inner}</p>`;
const linkHtml = ({ text, url }) => paragraph(`${esc(text)}<br><a href="${esc(url)}">${esc(url)}</a>`);

export function partHtml(part) {
  if (part.kind === "heading-image") return `<h3>${esc(part.heading)}</h3>`;
  return [
    part.heading ? `<h3>${esc(part.heading)}</h3>` : "",
    ...part.paragraphs.map((lines) => paragraph(lines.map((l) => esc(l.text)).join(" "))),
    part.link ? linkHtml(part.link) : "",
    part.after ? paragraph(part.after.map((l) => esc(l.text)).join(" ")) : "",
  ].join("\n");
}

/** 글자 수와 규격을 셀 때 쓰는 순수한 글 */
export const naverText = (naver, url) =>
  naverParts(naver, url)
    .map((p) => (p.kind === "heading-image" ? p.heading : [p.heading, prose(p.paragraphs), p.link && `${p.link.text}\n${url}`, p.after && prose([p.after])].filter(Boolean).join("\n\n")))
    .join("\n\n");

export function naverHtml(naver, url) {
  const body = naverParts(naver, url).map((p) => (p.kind === "heading-image" ? `${partHtml(p)}\n<p><img src="${p.file}" alt="${esc(p.alt)}" width="1080" height="810"></p>` : partHtml(p)));
  return `<!doctype html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${esc(naver.title.text)}</title>
<style>body{max-width:680px;margin:0 auto;padding:24px 18px;font:17px/1.75 "Apple SD Gothic Neo",sans-serif;word-break:keep-all}img{width:100%;height:auto}a{word-break:break-all}</style>
<h2>${esc(naver.title.text)}</h2>
${body.join("\n")}
</html>
`;
}
