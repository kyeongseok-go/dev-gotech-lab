/** 글을 문장으로 나누기와 기계 대조. 모델을 부르지 않는다. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { missing, roughLost } from "../draft/amounts.mjs";
import { hintsOf, problemsOf } from "../draft/checks.mjs";
import { shapeProblems } from "../draft/form.mjs";
import { fenced, readArticle } from "../draft/material.mjs";
import { plain } from "../story.mjs";
import { at, changed, goodDraft, material } from "./draft-sample.mjs";

const BLOG = path.join(import.meta.dirname, "../../../content/blog");
const why = (draft) => problemsOf(draft, material).map((p) => `${p.path}: ${p.why}`).join("\n");

test("글의 모든 문장은 원문에 글자 그대로 있고, 코드는 빠진다", () => {
  for (const file of readdirSync(BLOG)) {
    const mdx = readFileSync(path.join(BLOG, file), "utf8");
    const lost = readArticle(mdx).lines.filter((line) => !plain(mdx).includes(line));
    assert.deepEqual(lost, [], file);
  }
  assert.ok(!material.lines.some((l) => l.includes("secret")));
  assert.ok(at("바구니에 책을 넣으면") && at("도서관 근처 200가구") && at("| 하루에 옮기는 책 |"));
});

test("소수점, 파일 이름, 영문 약어에서는 문장을 자르지 않는다", () => {
  const { lines } = readArticle("---\ntitle: \"제목\"\n---\n\nGPT vs. Claude 를 견줬어요. 버전 1.5 와 logo.png 를 써요. 끝이에요.");
  assert.deepEqual(lines.slice(1), ["GPT vs. Claude 를 견줬어요.", "버전 1.5 와 logo.png 를 써요.", "끝이에요."]);
});

test("자료의 경계는 부를 때마다 다르고 글이 흉내 낼 수 없다", () => {
  const [a, b] = [fenced("자료", "글"), fenced("자료", "글")];
  assert.notEqual(a, b);
  const code = a.match(/자료 (\w+) 시작/)[1];
  assert.ok(a.endsWith(`<<<자료 ${code} 끝>>>`));
});

for (const [said, evidence, expected] of [
  ["3시간", "이틀에서 3시간으로", 0], ["3일", "이틀에서 3시간으로", 1], ["30%", "30퍼센트", 0], ["30배", "30%", 1], ["아홉 단계", "9단계로 풀었어요", 0], ["열 단계", "9단계로 풀었어요", 1],
  ["1.5초", "1.5초", 0], ["두 배", "2배", 0], ["절반", "50%", 0], ["절반", "30%", 1], ["2억 달러", "2억 원", 1], ["3만 9천 개", "3만 9천 개를 넘었어요", 0], ["39000개", "3만 9천 개", 0], ["오픈소스 세 개", "오픈소스 3종", 0], ["이번에는", "글", 0], ["한 장", "사진을 보내요", 0],
]) test(`'${said}' 를 '${evidence}' 와 견주면 없는 값이 ${expected}개`, () => assert.equal(missing(said, evidence).length, expected));

test("이름을 잇는 더하기표를 '이상'으로 읽지 않는다", () => {
  assert.deepEqual(roughLost("Next.js 15에서 생긴 일이에요.", "근데 Next.js 15 + Turbopack은 메모리에 들고 있어요."), []);
  assert.equal(roughLost("별이 3000개예요.", "별이 3000+ 개예요.").length, 1);
  assert.equal(roughLost("별이 3000개예요.", "별이 3000개+ 예요.").length, 1);
});

test("본보기 초안은 형식과 기계 대조를 통과한다", () => {
  assert.deepEqual(shapeProblems(goodDraft()), []);
  assert.equal(why(goodDraft()), "");
});

for (const [name, path_, value, expected] of [
  ["근거에 없는 숫자", "caption.1.0", { text: "반납 시간이 이틀에서 5시간으로 줄었어요.", from: ["time"] }, /caption\.1\.0: .*5/],
  ["바뀐 단위", "caption.1.0", { text: "반납 시간이 3일로 줄었어요.", from: ["time"] }, /3일/],
  ["한글로 적은 틀린 수", "caption.1.0", { text: "반납은 다섯 단계예요.", from: ["time"] }, /다섯 단계/],
  ["근거에 없는 영문 이름", "caption.0.0", { text: "Amazon이 드론을 들였어요.", from: ["bring"] }, /Amazon/],
  ["근거에 없는 한글 회사 이름", "caption.0.0", { text: "구글이 드론을 들였어요.", from: ["bring"] }, /구글/],
  ["없는 사실", "caption.0.0", { text: "드론을 들였어요.", from: ["nope"] }, /없는 사실/],
  ["빈 근거", "caption.0.0", { text: "드론을 들였어요.", from: [] }, /근거가 없습니다/],
  ["원문에 없는 문장 번호", "facts.0.at", [9999], /원문에 없는 문장 번호/],
  ["과장", "caption.0.0", { text: "역대급 드론을 들였어요.", from: ["bring"] }, /과장/],
  ["근거보다 센 말", "caption.0.0", { text: "동네 도서관이 처음으로 드론을 들였어요.", from: ["bring"] }, /부풀린/],
  ["하지 않은 체험", "caption.0.0", { text: "제가 드론을 불러 봤어요.", from: ["bring"] }, /글쓴이/],
  ["자기 계정에서 남처럼 부르는 말", "caption.0.0", { text: "글쓴이는 드론을 들였어요.", from: ["bring"] }, /남의 일처럼/],
  ["써 본 것처럼 쓴 말", "caption.0.0", { text: "드론을 써 보니 편해요.", from: ["bring"] }, /직접 써 본/],
  ["어림한 말이 빠진 값", "caption.0.0", { text: "드론은 하루에 책을 40권 옮겨요.", from: ["load"] }, /어림/],
  ["지난 글의 오늘", "caption.0.0", { text: "오늘 드론을 들였어요.", from: ["bring"] }, /때를 가리키는/],
  ["다른 말투", "caption.0.0", { text: "도서관이 드론을 들였습니다.", from: ["bring"] }, /~해요/],
  ["한 줄에 두 문장", "caption.0.0", { text: "드론을 들였어요. 책을 가져가요.", from: ["bring"] }, /한 문장/],
  ["화면을 깨는 기호와 주소", "caption.0.0", { text: "**드론**을 https://a.b 에서 봐요.", from: ["bring"] }, /기호/],
  ["긴 카드 제목", "scene_cards.0.title", { text: "동네 도서관이 이번에 새로 들인 아주 특별한 반납 드론 이야기", from: ["bring"] }, /깁니다/],
  ["원문에 없는 이름의 태그", "tags", ["도서관", "드론", "Amazon"], /tags: .*Amazon/],
]) test(`기계 대조는 ${name}을(를) 막는다`, () => assert.match(why(changed(path_, value)), expected));

const factIn = (text, source) => problemsOf(changed("facts.0", { id: "bring", text, at: [2] }), readArticle(`---\ntitle: "Dropbee 이야기"\n---\n\n${source}`)).filter((p) => p.path === "facts.0");
test("글쓴이가 정말 겪은 일은 근거가 있으면 쓸 수 있다", () => {
  assert.deepEqual(factIn("제가 드론을 직접 만들었어요.", "제가 드론을 직접 만들었어요."), []);
  assert.deepEqual(factIn("요약 기능에서 가치를 느꼈어요.", "가치를 느낀 건 요약 기능이었어요."), []);
  assert.equal(factIn("써 보니 편했어요.", "설치해서 써 본 후기는 아니에요.").length, 1);
});

test("다른 것이 직접 하지 않는다는 말은 글쓴이의 체험이 아니다", () => {
  assert.deepEqual(factIn("모델은 직접 클릭하지 않고 제안해요.", "모델은 제안만 해요."), []);
  assert.equal(factIn("드론을 직접 만들었어요.", "드론을 만든 곳이 있어요.").length, 1);
});

test("'세 개'를 '3종'으로, 글의 제목에 나온 이름을 그대로 쓸 수 있다", () => {
  assert.deepEqual(factIn("오픈소스 3종에서 골랐어요.", "오픈소스 세 개에서 골랐어요."), []);
  assert.deepEqual(factIn("Dropbee는 책을 가져가요.", "이 드론은 책을 가져가요."), []);
  assert.equal(factIn("Amazon은 책을 가져가요.", "이 드론은 책을 가져가요.").length, 1);
});

test("네이버 글에 원문 문장을 너무 많이 옮기면 그 줄들을 짚는다", () => {
  const copy = { text: "비가 오는 날에는 날지 못해요.", from: ["rain"] };
  const draft = [0, 1, 2].reduce((d, i) => changed(`naver.sections.${i}.text`, [[copy, copy, copy]], d), goodDraft());
  assert.match(why(draft), /naver\.sections\.0\.text\.0\.0: .*원문과 똑같습니다/);
});

test("쓰레드 본문이 500자를 넘으면 막는다", () => {
  const long = { text: "드론이 책을 가져가요", from: ["bring"] };
  assert.match(why(changed("threads_link", [Array.from({ length: 60 }, () => long)])), /threads_link.*500/);
});

test("뜻이 의심스러운 줄은 막지 않고 검토하는 쪽에 살필 점으로 넘긴다", () => {
  const hints = (value) => hintsOf(changed("caption.0.0", value), material).get("caption.0.0")?.join(" ") ?? "";
  assert.match(hints({ text: "비가 오는 날에도 드론이 날아요.", from: ["rain"] }), /못/);
  assert.match(hints({ text: "반납 시간이 늘었어요.", from: ["time"] }), /방향/);
  assert.match(hints({ text: "Dropbee는 이용료가 무료예요.", from: ["free"] }), /Dropbee.*맞는지/);
  assert.match(hints({ text: "도서관이 다른 동네로 넓혀요.", from: ["next"] }), /계획/);
  assert.match(hintsOf(changed("facts.3", { id: "time", text: "반납 시간이 이틀에서 3시간으로 줄었어요.", at: [at("3시간")] }), material).get("facts.3").join(" "), /바로 뒤 문장.*200가구/);
});

test("예로 든 값, '함께', 누구의 말이라는 표시가 빠지면 살필 점으로 넘긴다", () => {
  const hint = (text, source) => {
    const article = readArticle(`---\ntitle: "제목"\n---\n\n${source}`);
    return hintsOf(changed("facts.0", { id: "bring", text, at: [2] }), article).get("facts.0")?.join(" ") ?? "";
  };
  assert.match(hint("방마다 결정 2개를 확인했어요.", '방마다 "결정 2개"를 뽑아주는 게 유용했어요.'), /예로 든/);
  assert.match(hint("버튼 목록을 보내요.", "버튼 목록을 함께 보내요."), /함께/);
  assert.match(hint("영상을 저장하지 않아요.", "영상은 저장하지 않는다고 했어요."), /누구의 말/);
  assert.match(hint("100개가 쌓였을 때 유용했어요.", "안읽은 채팅방 100개가 쌓였을 때 유용했어요."), /채팅방 100개/);
  assert.equal(hint("채팅방 100개가 쌓였을 때 유용했어요.", "안읽은 채팅방 100개가 쌓였을 때 유용했어요."), "");
  assert.equal(hint("버튼 목록도 함께 보내요.", "버튼 목록을 함께 보내요."), "");
});

test("없던 인과, 이름 없는 '두 도구', 글쓴이일 수 있는 '사용자'를 살필 점으로 넘긴다", () => {
  const hint = (text) => hintsOf(changed("caption.0.0", { text, from: ["bring"] }), material).get("caption.0.0")?.join(" ") ?? "";
  assert.match(hint("그래서 드론을 들였어요."), /인과/);
  assert.match(hint("두 도구는 드론을 써요."), /이름/);
  assert.match(hint("사용자가 드론을 골랐어요."), /글쓴이 자신/);
  assert.equal(hint("사용자의 부탁도 글이에요."), "");
  assert.equal(hint("동네 도서관이 드론을 들였어요."), "");
});

for (const [name, path_, value, expected] of [
  ["모자란 카드", "scene_cards", goodDraft().scene_cards.slice(0, 3), /scene_cards/],
  ["빈 제목", "naver.title", { text: " ", from: ["bring"] }, /naver\.title/],
  ["글자가 아닌 값", "caption", "글", /caption/],
  ["빠진 자리", "youtube", undefined, /youtube/],
  ["겹치는 사실 이름", "facts.1.id", "bring", /겹칩니다/],
]) test(`형식 검사는 ${name}을(를) 찾는다`, () => assert.match(shapeProblems(changed(path_, value)).join("\n"), expected));
