import { plain } from "./story.mjs";

/** 채널 규격. 숫자는 2026-12-24 에 공식 문서와 대조했다. 어긴 것이 하나라도 있으면 build.mjs 가 멈춘다. */

const MB = 1024 * 1024;
export const LIMITS = {
  instagram: { width: 1080, height: 1350, bytes: 8 * MB, min: 2, max: 20, caption: 2200, tags: 30 },
  threads: { bytes: 8 * MB, min: 2, max: 20, text: 500, links: 5 },
  naver: { images: 3, copied: 0.3 },
  youtube: { title: 100, description: 5000, tags: 500 },
};

/** JPEG 의 크기를 읽는다. JPEG 이 아니면 null. 확장자는 믿지 않는다 */
export function jpegSize(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

export const countChars = (text) => [...text].length;

/** 쓰레드는 이모지를 UTF-8 바이트로 센다. 이어 붙인 이모지는 한 덩어리로 보고 통째로 바이트를 센다 */
export function countThreads(text) {
  const parts = new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(text);
  return [...parts].reduce((sum, { segment }) => sum + (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(segment) ? Buffer.byteLength(segment) : countChars(segment)), 0);
}

/** 유튜브가 세는 방식. 쉼표 자리마다 1자, 띄어쓰기가 있는 태그는 따옴표 2자를 더한다 */
export const countYoutubeTags = (tags) => tags.reduce((sum, t) => sum + countChars(t) + (t.includes(" ") ? 2 : 0), Math.max(0, tags.length - 1));

const hashtags = (text) => text.match(/#[\p{L}\p{N}_]+/gu) ?? [];
const links = (text) => text.match(/https?:\/\/\S+/g) ?? [];
const over = (name, count, max) => (count > max ? [`${name}이 너무 깁니다: ${count}/${max}`] : []);

function imageProblems(name, image, { width, height, bytes }) {
  const size = jpegSize(image.bytes);
  if (!size) return [`${name}: JPEG 이 아닙니다`];
  return [
    ...(width && (size.width !== width || size.height !== height) ? [`${name}: 크기가 ${size.width}x${size.height} 입니다. ${width}x${height} 이어야 합니다`] : []),
    ...(image.bytes.length > bytes ? [`${name}: 용량이 ${(image.bytes.length / MB).toFixed(1)}MB 입니다. ${bytes / MB}MB 까지입니다`] : []),
  ];
}

const countProblems = (name, count, { min, max }) => (count < min || count > max ? [`${name}: 그림이 ${count}장입니다. ${min}~${max}장이어야 합니다`] : []);

export function instagramProblems({ id, images, caption }) {
  const rule = LIMITS.instagram;
  const name = `인스타그램 ${id}`;
  return [
    ...countProblems(name, images.length, rule),
    ...images.flatMap((image) => imageProblems(`${name} ${image.name}`, image, rule)),
    ...over(`${name} 캡션`, countChars(caption), rule.caption),
    ...(hashtags(caption).length > rule.tags ? [`${name}: 해시태그가 ${hashtags(caption).length}개입니다. ${rule.tags}개까지입니다`] : []),
    ...(links(caption).length ? [`${name}: 원문 주소는 캡션이 아니라 프로필에 둡니다`] : []),
  ];
}

export function threadsProblems({ id, images, text, link }) {
  const rule = LIMITS.threads;
  const name = `쓰레드 ${id}`;
  return [
    ...over(`${name} 본문`, countThreads(text), rule.text),
    ...(links(text).length > rule.links ? [`${name}: 링크가 ${links(text).length}개입니다. ${rule.links}개까지입니다`] : []),
    ...(images.length && link ? [`${name}: 링크 카드는 글만 있는 게시물에서만 됩니다`] : []),
    ...(images.length ? countProblems(name, images.length, rule) : []),
    ...(!images.length && !link ? [`${name}: 그림도 링크 카드도 없습니다`] : []),
    ...images.flatMap((image) => imageProblems(`${name} ${image.name}`, image, rule)),
  ];
}

const sentences = (text) => text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length >= 12);

/** 원문과 글자까지 똑같은 문장의 비율 */
export function copiedShare(text, article) {
  const all = sentences(text);
  const original = plain(article);
  return all.length ? all.filter((s) => original.includes(s)).length / all.length : 0;
}

export function naverProblems({ images, text, url }, article) {
  const rule = LIMITS.naver;
  const share = copiedShare(text, article);
  const count = links(text).filter((l) => l === url).length;
  return [
    ...(images.length === rule.images ? [] : [`네이버: 그림이 ${images.length}장입니다. ${rule.images}장이어야 합니다`]),
    ...images.flatMap((image) => imageProblems(`네이버 ${image.name}`, image, { bytes: 8 * MB })),
    ...(share > rule.copied ? [`네이버: 문장의 ${Math.round(share * 100)}% 가 원문과 똑같습니다. ${rule.copied * 100}% 까지입니다`] : []),
    ...(count === 2 ? [] : [`네이버: 원문 링크는 첫머리와 끝에 하나씩 둡니다(지금 ${count}개)`]),
  ];
}

export function youtubeProblems({ title, description, tags }) {
  const rule = LIMITS.youtube;
  return [
    ...over("유튜브 제목", countChars(title), rule.title),
    ...over("유튜브 설명", Buffer.byteLength(description), rule.description),
    ...over("유튜브 태그", countYoutubeTags(tags), rule.tags),
    ...(/[<>]/.test(title + description) ? ["유튜브: 제목과 설명에는 < 와 > 를 쓸 수 없습니다"] : []),
    ...(links(description).length ? ["유튜브: 쇼츠 설명의 주소는 눌리지 않습니다. 채널 프로필로 안내합니다"] : []),
  ];
}
