import assert from "node:assert/strict";
import { test } from "node:test";
import { copiedShare, countThreads, countYoutubeTags, instagramProblems, jpegSize, naverProblems, threadsProblems, youtubeProblems } from "../rules.mjs";

/** 머리말만 있는 JPEG. APP0 뒤에 크기를 적은 SOF0 이 온다 */
function jpeg(width, height, size = 0) {
  const head = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3, 0, 0, 0]);
  return Buffer.concat([head, Buffer.alloc(size)]);
}
const cards = (n, bytes = jpeg(1080, 1350)) => Array.from({ length: n }, (_, i) => ({ name: `${i + 1}.jpg`, bytes }));
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const URL = "https://example.com/blog/x";

test("JPEG 의 가로와 세로를 읽고, PNG 는 JPEG 이 아니라고 한다", () => {
  assert.deepEqual(jpegSize(jpeg(1080, 1350)), { width: 1080, height: 1350 });
  assert.equal(jpegSize(PNG), null);
});

test("인스타그램 규격을 지키면 문제가 없다", () => {
  assert.deepEqual(instagramProblems({ id: "a", images: cards(7), caption: "안녕하세요 #태그" }), []);
});

for (const [name, given, expected] of [
  ["PNG", { images: cards(2, PNG) }, /JPEG 이 아닙니다/],
  ["다른 크기", { images: cards(2, jpeg(1080, 1080)) }, /1080x1080/],
  ["8MB 를 넘는 그림", { images: cards(2, jpeg(1080, 1350, 8 * 1024 * 1024)) }, /용량/],
  ["한 장", { images: cards(1) }, /그림이 1장/],
  ["21장", { images: cards(21) }, /그림이 21장/],
  ["2,201자 캡션", { caption: "가".repeat(2201) }, /2201\/2200/],
  ["해시태그 31개", { caption: Array.from({ length: 31 }, (_, i) => `#태그${i}`).join(" ") }, /해시태그가 31개/],
  ["캡션 속 주소", { caption: URL }, /프로필/],
]) test(`인스타그램은 ${name}을 막는다`, () => assert.match(instagramProblems({ id: "a", images: cards(2), caption: "글", ...given }).join("\n"), expected));

test("쓰레드는 이모지를 UTF-8 바이트로 센다", () => {
  assert.equal(countThreads("가나a"), 3);
  assert.equal(countThreads("👍"), 4);
  assert.equal(countThreads("👨‍👩‍👧"), 18);
});

test("쓰레드는 500자까지 받고 그림과 링크 카드를 함께 쓰지 못하게 한다", () => {
  assert.deepEqual(threadsProblems({ id: "a", images: [], text: "가".repeat(500), link: URL }), []);
  assert.match(threadsProblems({ id: "a", images: [], text: "가".repeat(501), link: URL }).join(), /501\/500/);
  assert.match(threadsProblems({ id: "a", images: cards(2), text: "글", link: URL }).join(), /글만 있는 게시물/);
  assert.match(threadsProblems({ id: "a", images: cards(1), text: "글" }).join(), /그림이 1장/);
  assert.match(threadsProblems({ id: "a", images: [], text: "글" }).join(), /링크 카드도 없습니다/);
});

test("네이버는 원문을 그대로 옮긴 글과 빠진 링크를 막는다", () => {
  const article = "이 문장은 원문에 그대로 있어요. 이 문장도 원문에 그대로 있어요.";
  const images = cards(3);
  assert.equal(copiedShare(article, article), 1);
  assert.equal(copiedShare("이 문장은 원문에 그대로 있어요.", "이 문장은 **원문**에 [그대로](https://a.b) 있어요."), 1);
  assert.match(naverProblems({ images, text: `${URL}\n${article}\n${URL}`, url: URL }, article).join(), /원문과 똑같습니다/);
  assert.match(naverProblems({ images, text: "새로 쓴 문장이에요 정말로요.", url: URL }, article).join(), /지금 0개/);
  assert.match(naverProblems({ images: cards(2), text: `${URL} ${URL}`, url: URL }, article).join(), /3장이어야/);
});

test("유튜브는 길이와 눌리지 않는 주소를 막는다", () => {
  assert.equal(countYoutubeTags(["가 나", "다"]), 7);
  assert.deepEqual(youtubeProblems({ title: "제목", description: "설명", tags: ["태그"] }), []);
  assert.match(youtubeProblems({ title: "가".repeat(101), description: URL, tags: ["가".repeat(501)] }).join("\n"), /제목이[\s\S]*태그이[\s\S]*눌리지/);
  assert.match(youtubeProblems({ title: "<b>", description: "", tags: [] }).join(), /쓸 수 없습니다/);
});
