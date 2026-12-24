/** 고르기 위한 확인 화면 한 장. 채널에서 보이는 모습, 글자 수, 내려받기, 그림 출처를 모은다. */
import { esc } from "./draw/base.mjs";
import { naverParts, partHtml } from "./naver-post.mjs";
import { countChars, countThreads, countYoutubeTags, LIMITS } from "./rules.mjs";
import { sourcesOf } from "./story.mjs";

const CSS = `
  :root { --ink: #15171f; --soft: #5a6072; --line: #dde1ea; --blue: #1746ff; }
  * { box-sizing: border-box; margin: 0; }
  html { scroll-padding-top: 72px; }
  body { font: 16px/1.6 "Pretendard Variable", "Apple SD Gothic Neo", sans-serif; color: var(--ink); background: #eef0f5; word-break: keep-all; overflow-wrap: anywhere; }
  header, main { max-width: 1180px; margin: 0 auto; padding: 0 18px; }
  header { padding-top: 36px; }
  h1 { font-size: 30px; line-height: 1.25; letter-spacing: -.03em; }
  h2 { font-size: 25px; letter-spacing: -.02em; }
  h3 { font-size: 18px; }
  header p { margin-top: 10px; color: var(--soft); max-width: 640px; }
  nav { position: sticky; top: 0; z-index: 5; background: #eef0f5; border-bottom: 1px solid var(--line); margin-top: 20px; }
  nav div { max-width: 1180px; margin: 0 auto; padding: 0 10px; display: flex; overflow-x: auto; }
  nav a { padding: 14px 10px; font-weight: 700; color: var(--ink); text-decoration: none; white-space: nowrap; }
  nav a:hover { color: var(--blue); }
  section { padding: 44px 0 12px; }
  section > p { color: var(--soft); margin-top: 6px; max-width: 680px; }
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 350px), 390px)); gap: 40px; margin-top: 24px; align-items: start; }
  .phone { background: #fff; border-radius: 28px; overflow: hidden; border: 1px solid var(--line); box-shadow: 0 14px 34px #1b22401c; max-width: 390px; }
  .who { display: flex; align-items: center; gap: 10px; padding: 14px 16px; font-weight: 700; font-size: 15px; }
  .who::before { content: "고"; width: 34px; height: 34px; border-radius: 50%; background: var(--ink); color: #fff; display: grid; place-items: center; font-size: 15px; }
  .deck { position: relative; }
  .track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .track img { flex: 0 0 100%; width: 100%; height: auto; scroll-snap-align: start; scroll-snap-stop: always; display: block; }
  .track.peek { gap: 8px; padding: 0 16px; scroll-padding-left: 16px; }
  .track.peek img { flex-basis: 82%; width: 82%; border-radius: 14px; }
  .deck button { position: absolute; top: 50%; margin-top: -22px; width: 44px; height: 44px; border: 0; border-radius: 50%; background: #fffffff2; color: var(--ink); font-size: 22px; line-height: 1; cursor: pointer; box-shadow: 0 2px 8px #0004; }
  .deck button[disabled] { visibility: hidden; }
  .prev { left: 8px; } .next { right: 8px; }
  .count { position: absolute; right: 12px; top: 12px; background: #000b; color: #fff; border-radius: 14px; padding: 2px 11px; font-size: 14px; }
  .text { padding: 14px 16px 18px; white-space: pre-line; font-size: 15px; }
  .text a { color: var(--blue); }
  .meta { margin-top: 14px; font-size: 15px; color: var(--soft); max-width: 390px; }
  .meta b { color: var(--ink); }
  .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; max-width: 390px; }
  .acts a, .acts button { border: 1px solid #b9c0d0; background: #fff; color: var(--ink); border-radius: 10px; min-height: 44px; padding: 9px 14px; font: inherit; font-size: 15px; font-weight: 600; text-decoration: none; cursor: pointer; }
  .acts a:hover, .acts button:hover { border-color: var(--blue); color: var(--blue); }
  :focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }
  .cut { display: flex; gap: 14px; margin-top: 22px; }
  .cut figure { flex: 1; } .cut figcaption { font-size: 14px; color: var(--soft); margin-top: 6px; }
  .cut img { width: 100%; object-fit: cover; display: block; }
  .link { display: block; margin: 0 16px 18px; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; text-decoration: none; color: inherit; }
  .link img { width: 100%; height: auto; display: block; } .link span { display: block; padding: 10px 14px 12px; font-size: 15px; font-weight: 700; } .link small { display: block; font-weight: 400; color: var(--soft); }
  .blog { padding: 22px 18px; font-size: 16px; line-height: 1.8; }
  .blog h3 { font-size: 19px; line-height: 1.4; margin: 30px 0 12px; } .blog h3.name { font-size: 23px; margin: 0 0 18px; }
  .blog p { margin-bottom: 14px; } .blog img { width: 100%; height: auto; display: block; margin-bottom: 14px; } .blog a { color: var(--blue); word-break: break-all; }
  ol.paste { list-style: none; padding: 0; margin-top: 16px; display: grid; gap: 8px; max-width: 390px; }
  .paste li { display: flex; align-items: center; justify-content: space-between; gap: 10px; background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 8px 8px 8px 16px; }
  .paste .acts { margin: 0; flex-wrap: nowrap; }
  table { border-collapse: collapse; width: 100%; margin-top: 16px; background: #fff; font-size: 15px; }
  th, td { text-align: left; vertical-align: top; padding: 12px 14px; border-bottom: 1px solid var(--line); }
  .wide { overflow-x: auto; }
  details { margin-top: 18px; background: #fff; border-radius: 14px; border: 1px solid var(--line); padding: 14px 16px; } summary { cursor: pointer; font-weight: 700; }
  footer { height: 60px; }
`;

const JS = `
  for (const deck of document.querySelectorAll(".deck")) {
    const track = deck.querySelector(".track"), count = deck.querySelector(".count"), [prev, next] = deck.querySelectorAll("button");
    const total = track.children.length, step = () => track.children[1].offsetLeft - track.children[0].offsetLeft;
    const at = () => (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4 ? total - 1 : Math.round(track.scrollLeft / step()));
    const show = () => { const i = at(); count.textContent = i + 1 + "/" + total; prev.disabled = i === 0; next.disabled = i === total - 1; };
    const go = (by) => track.scrollTo({ left: (at() + by) * step(), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    prev.onclick = () => go(-1); next.onclick = () => go(1);
    track.onkeydown = (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); go(by); } };
    track.addEventListener("scroll", show, { passive: true }); addEventListener("resize", show); show();
  }
  /* 휴대폰에서 http 로 열면 새 복사 기능이 막혀 있어, 고른 뒤 복사하는 예전 방법을 함께 쓴다 */
  for (const button of document.querySelectorAll("[data-copy]")) button.onclick = () => {
    const box = document.getElementById(button.dataset.copy), selection = getSelection(), range = document.createRange();
    box.hidden = false; range.selectNodeContents(box); selection.removeAllRanges(); selection.addRange(range);
    const done = document.execCommand("copy"); selection.removeAllRanges(); if (box.dataset.hide) box.hidden = true;
    const before = button.textContent; button.textContent = done ? "복사했어요" : "복사하지 못했어요"; setTimeout(() => { button.textContent = before; }, 1600);
  };
`;

const pad = (i) => `${String(i + 1).padStart(2, "0")}.jpg`;
const deck = (folder, alts, size, cls = "") => `<div class="deck"><div class="track ${cls}" tabindex="0" role="group" aria-label="카드 ${alts.length}장, 화살표 키로 넘기기">${alts.map((alt, i) => `<img src="${folder}/${pad(i)}" alt="${esc(alt)}" width="${size[0]}" height="${size[1]}">`).join("")}</div><button class="prev" aria-label="앞 카드">‹</button><button class="next" aria-label="다음 카드">›</button><span class="count" aria-live="polite"></span></div>`;
const downloads = (folder, count) => `<div class="acts">${Array.from({ length: count }, (_, i) => `<a download href="${folder}/${pad(i)}">${i + 1}번 그림</a>`).join("")}</div>`;
const copy = (id, label) => `<button type="button" data-copy="${id}">${label}</button>`;
const used = (count, max, what) => `<b>${what} ${count.toLocaleString("ko")}</b> / ${max.toLocaleString("ko")}자`;

function instagram(sets, root) {
  const one = (set) => {
    const folder = `${root}/instagram/${set.id}`;
    return `<article><h3>${esc(set.name)}</h3><div class="phone" style="margin-top:12px"><div class="who">내 계정</div>${deck(folder, set.alt_text, [1080, 1350])}<div class="text" id="ig-${set.id}">${esc(set.caption)}</div></div>
      <p class="meta">${used(countChars(set.caption), LIMITS.instagram.caption, "캡션")}, 카드 ${set.alt_text.length}장${set.is_ai_generated ? ", AI 그림이 있어 올릴 때 AI 표시를 켜요" : ", AI 그림이 없어요"}</p>
      <div class="acts">${copy(`ig-${set.id}`, "캡션 복사")}</div>${downloads(folder, set.alt_text.length)}
      <div class="cut"><figure><img src="${folder}/01.jpg" alt="" style="aspect-ratio:3/4"><figcaption>목록에서 3:4로 잘린 모습</figcaption></figure><figure><img src="${folder}/01.jpg" alt="" style="aspect-ratio:1"><figcaption>정사각으로 잘린 모습</figcaption></figure></div></article>`;
  };
  return `<section id="instagram"><h2>인스타그램, 둘 중 하나를 골라요</h2><p>가안은 내 화면이 어디로 가는지를 3D 장면으로, 나안은 클릭 한 번이 지나가는 아홉 단계를 메일 화면으로 보여 줘요.</p><div class="pair">${sets.map(one).join("")}</div></section>`;
}

function threads([link, images], { root, story, og }) {
  const folder = `${root}/threads/images`;
  const text = (t) => `<div class="text" id="th-${t.id}">${esc(t.text)}</div>`;
  return `<section id="threads"><h2>쓰레드, 상황에 따라 골라 써요</h2><div class="pair">
    <article><h3>가. 글과 링크 카드</h3><div class="phone" style="margin-top:12px"><div class="who">내 계정</div>${text(link)}<a class="link" href="${esc(link.link_attachment)}"><img src="${og}" alt="" width="1200" height="675"><span><small>${esc(new URL(link.link_attachment).host)}</small>${esc(story.source.title)}</span></a></div><p class="meta">${used(countThreads(link.text), LIMITS.threads.text, "본문")}</p><div class="acts">${copy("th-link", "본문 복사")}</div></article>
    <article><h3>나. 그림 두 장과 글</h3><div class="phone" style="margin-top:12px"><div class="who">내 계정</div>${text(images)}${deck(folder, images.alt_text, [1080, 1350], "peek")}<div style="height:18px"></div></div><p class="meta">${used(countThreads(images.text), LIMITS.threads.text, "본문")}, 그림 ${images.alt_text.length}장</p><div class="acts">${copy("th-images", "본문 복사")}</div>${downloads(folder, images.alt_text.length)}</article></div></section>`;
}

function naver({ title, tags, text, url }, { root, story }) {
  const parts = naverParts(story.naver, url);
  const rows = parts.map((p, i) => (p.kind === "heading-image"
    ? `<li><span>소제목과 ${p.id}</span><span class="acts">${copy(`nv-${i}`, "제목 복사")}<a download href="${root}/naver/${p.file}">그림 받기</a></span></li>`
    : `<li><span>${p.id}</span><span class="acts">${copy(`nv-${i}`, "글 복사")}</span></li>`));
  const body = parts.map((p, i) => `<div id="nv-${i}">${partHtml(p)}</div>${p.kind === "heading-image" ? `<img src="${root}/naver/${p.file}" alt="${esc(p.alt)}" width="1080" height="810">` : ""}`);
  return `<section id="naver"><h2>네이버 블로그, 사람이 붙여 넣어요</h2><p>위에서부터 차례로 복사해 붙이고, 그림은 받아서 그 자리에 넣어요. 원문 전체를 옮기지 않고 새로 쓴 요약이에요.</p><div class="pair">
    <article class="phone blog"><h3 class="name" id="nv-title">${esc(title)}</h3>${body.join("")}</article>
    <article><h3>붙여 넣는 차례</h3><ol class="paste"><li><span>제목</span><span class="acts">${copy("nv-title", "제목 복사")}</span></li>${rows.join("")}<li><span>태그</span><span class="acts">${copy("nv-tags", "태그 복사")}</span></li></ol>
      <p class="meta" id="nv-tags">${tags.map((t) => `#${esc(t)}`).join(" ")}</p><p class="meta"><b>본문 ${countChars(text).toLocaleString("ko")}자</b>, 그림 3장, 원문 링크 2곳</p><div class="acts"><a href="${root}/naver/post.html">글만 따로 열기</a></div></article></div></section>`;
}

const youtube = ({ title, description, tags }, root) => `<section id="youtube"><h2>유튜브 쇼츠, 글자만 있어요</h2><p>영상은 이 묶음에 없어요. 쇼츠 설명의 주소는 눌리지 않아서 주소 대신 채널 프로필로 안내해요.</p><div class="pair"><article><div class="phone"><div class="text"><b id="yt-title">${esc(title)}</b></div><div class="text" id="yt-text" style="padding-top:0">${esc(description)}</div><div class="text" id="yt-tags" style="padding-top:0;color:var(--soft)">${tags.map(esc).join(", ")}</div></div></article>
  <article><p class="meta" style="margin-top:0">${used(countChars(title), LIMITS.youtube.title, "제목")}<br>${used(Buffer.byteLength(description), LIMITS.youtube.description, "설명").replace("자", "바이트")}<br>${used(countYoutubeTags(tags), LIMITS.youtube.tags, "태그")}</p><div class="acts">${copy("yt-title", "제목 복사")}${copy("yt-text", "설명 복사")}${copy("yt-tags", "태그 복사")}<a download href="${root}/youtube/video.json">업로드용 JSON</a></div></article></div></section>`;

function sources({ story, url }, root) {
  const { lines } = sourcesOf(story, url);
  const row = (name, where) => `<tr><td>${name}</td><td>${where}</td></tr>`;
  return `<section id="sources"><h2>그림 출처와 문장 근거</h2><table><tbody>
    ${row("인스타그램 가안의 3D 그림 7장", "ChatGPT로 새로 만들었어요. 글자는 그림 위에 따로 얹었어요.")}
    ${row("나안, 쓰레드, 네이버 그림", "코드로 그렸어요. 메일과 로그인, 승인 화면은 설명용 예시이고 실제 제품 화면이 아니에요.")}
    ${row("OpenAI 로고", '<a href="https://openai.com/brand/">OpenAI 브랜드 페이지</a>')}
    ${row("Freefall, Opensky, DeskDive 로고", '각 저장소: <a href="https://github.com/walidboulanouar/freefall">Freefall</a>, <a href="https://github.com/saadkamal/opensky">Opensky</a>, <a href="https://github.com/lymvista/DeskDive">DeskDive</a>')}
    ${row("쓰레드 링크 카드 그림", "블로그의 대표 이미지예요. 실제 카드는 쓰레드가 주소를 읽어 만들어요.")}</tbody></table>
    <details><summary>문장 ${lines.length}개의 원문 근거 보기</summary><div class="wide"><table><thead><tr><th>나가는 문장</th><th>원문</th></tr></thead><tbody>${lines.map((l) => `<tr><td>${esc(l.text)}</td><td>${l.guide ? "안내 문장" : l.quotes.map((q) => esc(q.quote)).join("<br><br>")}</td></tr>`).join("")}</tbody></table></div></details>
    <div class="acts"><a download href="${root}/sources.json">근거 파일 받기</a></div></section>`;
}

export function previewHtml({ story, url, texts }) {
  const root = `../${story.id}`;
  const place = { root, story, og: `${story.id}-og.jpg` };
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>채널별 시안: ${esc(story.source.title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"><style>${CSS}</style></head><body>
<header><h1>글 한 편, 채널 네 곳</h1><p>${esc(story.source.title)}. 아직 아무 데도 올리지 않았어요. 주소는 <span style="word-break:break-all">${esc(new URL(url).host)}</span> 기준이라, 도메인을 바꾸면 다시 만들어요.</p></header>
<nav aria-label="채널"><div><a href="#instagram">인스타그램</a><a href="#threads">쓰레드</a><a href="#naver">네이버</a><a href="#youtube">유튜브</a><a href="#sources">출처와 근거</a></div></nav>
<main>${instagram(texts.instagram, root)}${threads(texts.threads, place)}${naver(texts.naver, place)}${youtube(texts.youtube, root)}${sources({ story, url }, root)}</main><footer></footer><script>${JS}</script></body></html>
`;
}
