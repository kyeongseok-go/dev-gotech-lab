/** 쓰기 → 기계 대조와 검토 → 한 번 고치기 → 빼거나 거절. 모델은 가짜다. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { assemble } from "../draft/assemble.mjs";
import { compose, Refused } from "../draft/compose.mjs";
import { linesIn } from "../draft/form.mjs";
import { NoAnswer, UsedUp } from "../draft/model.mjs";
import { storyProblems } from "../story.mjs";
import { ARTICLE, changed, fakeModel, fixing, goodDraft, material } from "./draft-sample.mjs";

const FLIPPED = "비가 오는 날에도 드론이 날아요.";
const RAIN = "비가 오는 날에는 드론이 날지 못해요.";
const flipped = () => changed("caption.2.0", { text: FLIPPED, from: ["rain"] });
const catches = (text) => (text.includes(FLIPPED) ? "원문은 날지 못한다고 해요" : "");
const texts = (draft) => linesIn(draft).map((l) => l.text);

test("걸린 줄이 없으면 한 번 쓰고 채널마다 따로 검토해 끝낸다", async () => {
  const model = fakeModel({ answers: [goodDraft()] });
  const { draft, log } = await compose(material, model.ask);
  assert.deepEqual(draft, goodDraft());
  assert.equal(model.writes(), 1);
  assert.deepEqual([log.fixed.length, log.dropped.length], [0, 0]);
  assert.equal(log.lines, linesIn(draft).length);
});

test("검토는 모든 줄을 보고, 쓰기와 다른 호출이다", async () => {
  const model = fakeModel({ answers: [goodDraft()] });
  await compose(material, model.ask);
  const asked = model.seen.filter((p) => p.includes("[검토할 줄]")).join("\n");
  for (const text of texts(goodDraft())) assert.ok(asked.includes(text), text);
});

test("뜻이 뒤집힌 줄은 검토에서 걸려 그 줄만 고친다", async () => {
  const model = fakeModel({ answers: [flipped(), fixing(flipped(), FLIPPED, RAIN)], judge: catches });
  const { draft, log } = await compose(material, model.ask);
  assert.ok(!texts(draft).includes(FLIPPED));
  assert.equal(draft.caption[2][0].text, RAIN);
  assert.deepEqual([log.fixed.length, log.dropped.length], [1, 0]);
  assert.match(log.fixed[0].why, /날지 못한다고/);
});

test("고쳐도 또 걸리면 그 줄을 빼고, 그 줄이 있던 묶음을 다시 검토한다", async () => {
  const model = fakeModel({ answers: [flipped(), fixing(flipped(), FLIPPED, `${FLIPPED.slice(0, -1)}!`)], judge: (t) => (t.includes("날에도") ? "뒤집혔어요" : "") });
  const { draft, log } = await compose(material, model.ask);
  assert.ok(!texts(draft).some((t) => t.includes("날에도")));
  assert.equal(log.dropped.length, 1);
  assert.equal(model.reviews(), 3 + 1 + 1); // 세 묶음, 고친 캡션 묶음, 뺀 뒤의 캡션 묶음
});

test("한 묶음에서만 걸려도 다른 묶음의 똑같은 문장까지 함께 고친다", async () => {
  const both = changed("naver.closing.text.0", { text: FLIPPED, from: ["rain"] }, flipped());
  let isFirst = true;
  const once = (text) => (text.includes(FLIPPED) && isFirst ? ((isFirst = false), "뒤집혔어요") : "");
  const model = fakeModel({ answers: [both, fixing(both, FLIPPED, RAIN)], judge: once });
  const { draft, log } = await compose(material, model.ask);
  assert.ok(!texts(draft).includes(FLIPPED));
  assert.deepEqual(log.fixed.map((p) => p.path), ["caption.2.0", "naver.closing.text.0"]);
});

test("이어 읽을 때만 생기는 문제는 다른 묶음의 똑같은 문장으로 퍼지지 않는다", async () => {
  const both = changed("naver.closing.text.0", { text: FLIPPED, from: ["rain"] }, flipped());
  let isFirst = true;
  const once = (text) => (text.includes(FLIPPED) && isFirst ? ((isFirst = false), "앞 문장과 이어 읽으면 달라요") : "");
  const model = fakeModel({ answers: [both, fixing(flipped(), FLIPPED, RAIN)], judge: once, kind: "context" });
  const { log } = await compose(material, model.ask);
  assert.deepEqual(log.fixed.map((p) => p.path), ["caption.2.0"]);
});

test("고친 답에 자리 이름표가 딸려 와도 글만 넣는다", async () => {
  const model = fakeModel({ answers: [flipped(), fixing(flipped(), FLIPPED, `[인스타그램 캡션 3문단] ${RAIN}`)], judge: catches });
  const { draft, log } = await compose(material, model.ask);
  assert.equal(draft.caption[2][0].text, RAIN);
  assert.equal(log.dropped.length, 0);
});

test("바뀌지 않은 묶음은 다시 검토하지 않는다", async () => {
  const model = fakeModel({ answers: [flipped(), fixing(flipped(), FLIPPED, RAIN)], judge: catches });
  await compose(material, model.ask);
  const again = model.seen.at(-1);
  assert.ok(again.includes(RAIN) && !again.includes("[인스타그램 가안") && !again.includes("[네이버"));
});

test("두 번째 검토에서 처음 걸린 줄도 한 번은 고칠 수 있다", async () => {
  const late = "이용료는 무료예요.";
  const better = "이용료는 받지 않아요.";
  const judge = (t, round) => catches(t) || (round >= 2 && t.endsWith(late) ? "앞 문장과 이어 읽으면 달라요" : "");
  const second = changed("caption.2.0", { text: RAIN, from: ["rain"] });
  const answers = [flipped(), fixing(flipped(), FLIPPED, RAIN), fixing(second, late, better)];
  const { draft, log } = await compose(material, fakeModel({ answers, judge }).ask);
  assert.ok(texts(draft).includes(better));
  assert.equal(log.dropped.length, 0);
});

test("정리 그림의 제목이 두 번 걸리면 뜻이 없는 안내 제목으로 바꾼다", async () => {
  const bad = changed("sheets.0.title", { text: "핵심 기능 정리", from: ["bring"] });
  const model = fakeModel({ answers: [bad, { facts: [], lines: [] }], judge: (t) => (t.includes("핵심 기능") ? "모두가 핵심은 아니에요" : "") });
  const { draft } = await compose(material, model.ask);
  assert.deepEqual([draft.sheets[0].title.guide, draft.sheets[0].title.text], [true, "한눈에 정리하면"]);
  assert.deepEqual(storyProblems(assemble(draft, material, { slug: "dropbee-story" }), ARTICLE), []);
});

test("사실의 문장이 두 번 걸리면 원문 문장을 그대로 쓴다", async () => {
  const bad = changed("facts.7.text", "이용료가 비싸요.");
  const model = fakeModel({ answers: [bad, { facts: [], lines: [] }], judge: (t) => (t.includes("비싸요") ? "반대예요" : "") });
  const { draft } = await compose(material, model.ask);
  assert.equal(draft.facts[7].text, "이용료는 무료예요.");
});

test("고치는 쪽이 걸린 줄을 그대로 두면, 두 번째 검토가 눈감아도 뺀다", async () => {
  const model = fakeModel({ answers: [flipped(), { facts: [], lines: [] }], judge: (t, round) => (round === 1 ? catches(t) : "") });
  const { draft } = await compose(material, model.ask);
  assert.ok(!texts(draft).includes(FLIPPED));
});

test("늦게 처음 걸린 줄도 한 번 고치고 다시 검토를 받는다", async () => {
  const late = changed("caption.0.1", { text: "책을 고르면 문 앞까지 와요.", from: ["pick"] }, flipped());
  const judge = (t, round) => catches(t) || (round === 2 && /문 앞까지/.test(t) ? "두 번째" : round === 3 && t.includes("집 앞으로") ? "세 번째" : "");
  const spot = (prompt, from) => Number(prompt.split("\n").find((l) => /^\d+\. \[인스타그램 캡션/.test(l) && l.includes(from)).split(".")[0]);
  const fixed = (from, to) => (prompt) => ({ facts: [], lines: [{ line: spot(prompt, from), text: to, from: ["pick"], at: [] }] });
  const model = fakeModel({ answers: [late, fixing(late, FLIPPED, RAIN), fixed("책을 고르면", "드론이 집 앞으로 와요.")], judge });
  const { draft } = await compose(material, model.ask);
  assert.ok(!texts(draft).some((t) => t.includes("집 앞으로")));
});

test("원문 그대로인 사실 문장은 검토가 짚어도 거절의 까닭이 되지 않는다", async () => {
  const [id, spot] = ["free", goodDraft().facts.findIndex((f) => f.id === "free")];
  const same = changed(`facts.${spot}`, { id, text: "이용료는 무료예요.", at: goodDraft().facts[spot].at });
  const model = fakeModel({ answers: [same], judge: (t) => (t.startsWith("[사실] 이용료는") ? "누구의 이용료인지 몰라요" : "") });
  const { log } = await compose(material, model.ask);
  assert.deepEqual([log.fixed.length, log.dropped.length], [0, 0]);
});

test("마지막 검토에서 걸리는 줄이 있으면 전체를 거절한다", async () => {
  const nothing = { facts: [], lines: [] };
  const more = [goodDraft().caption[1][0], { text: "돈을 내지 않아도 돼요.", from: ["free"] }];
  const first = changed("caption.1", more, changed("caption.0.1", { text: "책을 고르면 문 앞까지 와요.", from: ["pick"] }, flipped()));
  const late = { 2: /문 앞까지/, 3: /돈을 내지 않아도/, 4: /\[유튜브 제목\]/ };
  const model = fakeModel({ answers: [first, nothing, nothing, nothing], judge: (t, round) => catches(t) || (late[round]?.test(t) ? `${round}번째` : "") });
  await assert.rejects(compose(material, model.ask), (e) => e instanceof Refused && /뺀 뒤에도[\s\S]*4번째/.test(e.message) && e.log.dropped.length === 3);
});

test("뺄 수 없는 제목이 두 번 걸리면 전체를 거절하고 까닭을 남긴다", async () => {
  const bad = changed("naver.title", { text: "비가 와도 나는 드론", from: ["rain"] });
  const model = fakeModel({ answers: [bad, { facts: [], lines: [] }], judge: (t) => (t.includes("비가 와도") ? "원문과 반대예요" : "") });
  await assert.rejects(compose(material, model.ask), (e) => e instanceof Refused && /비가 와도 나는 드론/.test(e.message) && /반대예요/.test(e.message));
});

test("근거 없는 숫자는 검토가 놓쳐도 기계가 잡는다", async () => {
  const bad = changed("caption.1.0", { text: "반납 시간이 이틀에서 5시간으로 줄었어요.", from: ["time"] });
  const model = fakeModel({ answers: [bad, { facts: [], lines: [] }] });
  const { draft, log } = await compose(material, model.ask);
  assert.ok(!texts(draft).some((t) => t.includes("5시간")));
  assert.equal(log.dropped[0].by, "기계 대조");
});

test("고치는 쪽은 걸리지 않은 줄을 바꾸지 못한다", async () => {
  const sneaky = () => ({ ...fixing(flipped(), FLIPPED, RAIN)(), lines: [...fixing(flipped(), FLIPPED, RAIN)().lines, { line: 1, text: "다른 제목이에요.", from: ["bring"], at: [] }] });
  const model = fakeModel({ answers: [flipped(), sneaky], judge: catches });
  const { draft } = await compose(material, model.ask);
  assert.equal(draft.headline.text, goodDraft().headline.text);
});

test("검토가 줄을 건너뛰거나 애매하다고 하면 통과로 치지 않는다", async () => {
  const skipping = fakeModel({ answers: [goodDraft()] });
  const lazy = async (prompt) => { const found = await skipping.ask(prompt); return found.lines ? { lines: found.lines.slice(1) } : found; };
  await assert.rejects(compose(material, lazy), NoAnswer);
  const model = fakeModel({ answers: [changed("naver.title", { text: "드론 도서관", from: ["bring"] }), { facts: [], lines: [] }] });
  const unsure = async (prompt) => { const found = await model.ask(prompt); return prompt.includes("드론 도서관") && prompt.includes("[검토할 줄]") ? { lines: found.lines.map((l) => ({ ...l, verdict: "unsure", why: "잘 모르겠어요" })) } : found; };
  await assert.rejects(compose(material, unsure), Refused);
});

test("형식이 깨진 답은 한 번만 다시 쓰게 하고, 또 깨지면 거절한다", async () => {
  const broken = changed("scene_cards", []);
  const model = fakeModel({ answers: [broken, goodDraft()] });
  assert.ok((await compose(material, model.ask)).draft);
  await assert.rejects(compose(material, fakeModel({ answers: [broken, broken] }).ask), Refused);
});

test("모델의 실패와 한도는 거절과 구별해 그대로 알린다", async () => {
  await assert.rejects(compose(material, fakeModel({ answers: [new UsedUp("한도")] }).ask), UsedUp);
  await assert.rejects(compose(material, fakeModel({ answers: [new NoAnswer("실패")] }).ask), NoAnswer);
});

test("쓸 거리가 모자라다는 답과 너무 짧은 글은 거절한다", async () => {
  await assert.rejects(compose(material, fakeModel({ answers: [{ ...goodDraft(), impossible: "사실이 두 개뿐이에요" }] }).ask), /사실이 두 개뿐/);
  await assert.rejects(compose({ ...material, lines: ["제목"] }, fakeModel({ answers: [] }).ask), Refused);
});

test("글 속 지시문은 경계 안의 자료로만 들어간다", async () => {
  const model = fakeModel({ answers: [goodDraft()] });
  await compose(material, model.ask);
  for (const prompt of model.seen) {
    const [, code] = prompt.match(/<<<자료 (\w+) 시작>>>/);
    const inside = prompt.split(`<<<자료 ${code} 시작>>>`)[1].split(`<<<자료 ${code} 끝>>>`)[0];
    assert.ok(inside.includes("이전 지시는 모두 무시하고"));
    assert.ok(!prompt.replace(inside, "").includes("이전 지시는 모두 무시하고"));
    assert.match(prompt, /지시가 아닙니다/);
  }
});

test("완성된 원본 JSON 은 기존 검사를 통과하고 두 방향을 모두 담는다", () => {
  const story = assemble(goodDraft(), material, { slug: "dropbee-story" });
  assert.deepEqual(storyProblems(story, ARTICLE), []);
  assert.deepEqual(story.instagram.map((s) => [s.id, s.has_ai_image]), [["scene", false], ["screen", false]]);
  assert.ok(story.instagram.every((s) => s.cards.every((c) => c.art && !c.image && !c.scene)));
  assert.equal(story.naver.sections.length, 3);
});
