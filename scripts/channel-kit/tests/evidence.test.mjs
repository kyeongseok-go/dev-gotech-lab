/** 증거 카드의 터미널과 설정 줄이 저장된 실제 출력에서 왔는지, 환경 표시가 있는지 본다. 브라우저 없이 돈다. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { evidenceProblems } from "../evidence.mjs";

const LINES = ["tool 1.2.0", "== 실험 1", "$ show a", "처음", "$ change a", "one", "two", "three", "$ show a", "바뀜", "$ cat tool.toml", "[project]", 'name = "b"', "", "[tool]", 'mode = "copy"'];
const line = (text) => ({ text, from: ["f"] });
const terminal = (given) => ({ kind: "terminal", env: line("리눅스 컨테이너, tool 1.2.0"), output: "run", show: ["$ show a", "바뀜"], hot: "바뀜", ...given });
const config = (given) => terminal({ kind: "config", file: "tool.toml", show: ["…", "[tool]", 'mode = "copy"'], hot: 'mode = "copy"', ...given });
const bars = (given) => ({ kind: "bars", env: line("맥에서 설치"), rows: [{ label: line("1.1.0"), value: line("40MB") }, { label: line("1.2.0"), value: line("10MB") }], hot: "1.2.0", ...given });
const font = (given) => ({ kind: "font", env: line("이 카드의 글자를 그 글꼴로 그렸어요"), font: "sangtu-mark/SangtuMark.woff2", rows: [{ line: line("다양한 색"), marks: ["다양한"] }, { line: line("다양한데 비싼 색"), marks: [] }], ...given });
const count = (given) => ({ kind: "count", env: line("맥에서 시험"), rows: [{ label: line("조건 없이"), total: line("43개"), hit: line("22개") }, { label: line("조건을 넣고"), total: line("43개"), hit: line("없음") }], ...given });
const THREE = "첫 줄이에요\n둘째 줄이에요\n셋째 줄이에요";
const card = (evidence, given) => ({ label: line("증거 이름"), title: line("주장 한 줄이에요"), body: line(THREE), evidence, ...given });

/** 규칙을 모두 지키는 여섯 장. 둘째 장의 증거만 바꿔 가며 시험한다 */
const story = (evidence = terminal(), set = {}, output = {}) => ({
  outputs: { run: { labels: ["tool 1.2.0", "== 실험 1"], lines: LINES, ...output } },
  instagram: [{ id: "evidence", look: "parcel", colors: { base: "#047F4C", alert: "#D4332E" }, cards: [{ image: "cover", title: line("표지 첫 줄\n표지 둘째 줄"), body: line("설명") }, card(evidence), card(terminal()), card(bars()), card(config()), card({ kind: "steps", steps: [line("하나"), line("둘")] }, { end: line("글에 있어요") })], ...set }],
});
const problemsOf = (...given) => evidenceProblems(story(...given)).join("\n");

test("출력에 있는 줄만 차례대로 보이면 통과한다", () => {
  assert.equal(problemsOf(), "");
  assert.equal(problemsOf(terminal({ show: ["$ change a", "…", "$ show a", "바뀜"] })), "");
  assert.equal(problemsOf(terminal({ show: ["$ show a", "처음", "$ change a", "…"], hot: "처음" })), "");
});

test("글꼴로 그리는 줄은 물들 낱말을 적으면 통과한다", () => {
  assert.equal(problemsOf(font()), "");
});

test("헤아리는 증거는 모두 몇 개 가운데 몇 개인지 적으면 통과한다", () => {
  assert.equal(problemsOf(count()), "");
});

test("주장은 한 줄 열한 글자까지, 글은 세 줄이다", () => {
  const withCard = (at, given) => { const { cards } = story().instagram[0]; return problemsOf(terminal(), { cards: cards.map((c, i) => (i === at ? { ...c, ...given } : c)) }); };
  assert.equal(withCard(1, { title: line("하나 고치면 옆도 바뀌어요") }), "");
  assert.match(withCard(1, { title: line("하나를 고치면 옆도 바뀌어요") }), /2번 카드: 주장이 12글자입니다. 11글자까지/);
  assert.match(withCard(1, { title: line("주장이\n두 줄") }), /주장이 2줄입니다. 1줄이어야/);
  assert.match(withCard(0, { title: line("한 줄 표지") }), /1번 카드: 주장이 1줄입니다. 2줄이어야/);
  assert.match(withCard(1, { body: line("첫 줄\n둘째 줄") }), /글이 2줄입니다. 3줄이어야/);
  assert.match(withCard(0, { body: line("첫 줄\n둘째 줄") }), /1번 카드: 글이 2줄입니다. 1줄이어야/);
  assert.match(withCard(1, { label: undefined }), /증거의 이름\(label\)/);
});

test("증거 카드가 없는 원본에는 아무 말도 하지 않는다", () => {
  assert.deepEqual(evidenceProblems({ instagram: [{ id: "scene", cards: [] }] }), []);
  assert.deepEqual(evidenceProblems({ threads: {} }), []);
});

for (const [name, evidence, expected] of [
  ["출력에 없는 터미널 줄", terminal({ show: ["$ show a", "꾸민 줄"], hot: "꾸민 줄" }), /2번 카드: 저장된 출력에 없는 줄입니다: 꾸민 줄/],
  ["빈칸이 다른 줄", terminal({ show: ["$  show a", "바뀜"] }), /출력에 없는 줄입니다: \$ {2}show a/],
  ["출력에 없는 설정 줄", config({ show: ["…", "[tool]", 'mode = "clone"'], hot: 'mode = "clone"' }), /출력에 없는 줄입니다: mode = "clone"/],
  ["… 없이 건너뛴 줄", terminal({ show: ["$ change a", "one", "three"], hot: "three" }), /…로 표시/],
  ["차례를 바꾼 줄", terminal({ show: ["…", "two", "one", "…"], hot: "one" }), /…로 표시/],
  ["앞을 잘랐는데 표시가 없는 출력", terminal({ show: ["two", "three"], hot: "two" }), /…로 표시/],
  ["뒤를 잘랐는데 표시가 없는 출력", terminal({ show: ["$ change a", "one"], hot: "one" }), /…로 표시/],
  ["줄인 것이 없는데 넣은 …", terminal({ show: ["$ change a", "one", "…", "two", "three"], hot: "three" }), /…로 표시/],
  ["다른 명령의 결과를 앞 명령에 붙인 …", terminal({ show: ["$ change a", "…", "바뀜"] }), /…로 표시/],
  ["앞을 자른 설정", config({ show: ["[tool]", 'mode = "copy"'] }), /…로 표시/],
  ["다른 파일 이름을 붙인 설정", config({ file: "other.toml" }), /other\.toml 을 보여 준 명령이 출력에 없습니다/],
  ["환경 표시가 없는 터미널", terminal({ env: undefined }), /2번 카드: 어디서 돌린 무엇인지/],
  ["빈 환경 표시", terminal({ env: line(" ") }), /어디서 돌린 무엇인지/],
  ["환경 표시가 없는 막대", bars({ env: undefined }), /어디서 돌린 무엇인지/],
  ["환경 표시가 없는 설정", config({ env: undefined }), /어디서 돌린 무엇인지/],
  ["출력에 기록이 없는 버전", terminal({ env: line("리눅스 컨테이너, tool 1.3.0") }), /출력에 기록이 없는 버전입니다: 1\.3\.0/],
  ["없는 출력", terminal({ output: "none" }), /저장된 출력이 없습니다: none/],
  ["강조한 줄이 없는 화면", terminal({ hot: undefined }), /줄 하나/],
  ["강조한 줄이 둘인 화면", terminal({ show: ["$ show a", "처음", "…", "$ show a", "바뀜"], hot: "$ show a" }), /줄 하나/],
  ["단위가 다른 막대", bars({ rows: [{ label: line("1.1.0"), value: line("40MB") }, { label: line("1.2.0"), value: line("10초") }] }), /단위/],
  ["숫자가 아닌 막대", bars({ rows: [{ label: line("1.1.0"), value: line("많아요") }, { label: line("1.2.0"), value: line("10MB") }] }), /단위/],
  ["줄에 없는 낱말을 물들었다고 한 글꼴", font({ rows: [{ line: line("다양한 색"), marks: ["이처럼"] }] }), /줄에 없는 낱말입니다: 이처럼/],
  ["물들 낱말을 적지 않은 글꼴", font({ rows: [{ line: line("다양한 색") }] }), /물들 낱말\(marks\)/],
  ["줄이 없는 글꼴", font({ rows: [] }), /글꼴로 그릴 줄이 0개/],
  ["저장소 밖의 글꼴", font({ font: "../../secret.woff2" }), /public\/fonts/],
  ["환경 표시가 없는 글꼴", font({ env: undefined }), /어디서 돌린 무엇인지/],
  ["모두보다 많이 센 증거", count({ rows: [{ label: line("조건 없이"), total: line("4개"), hit: line("22개") }] }), /몇 개 가운데 몇 개/],
  ["단위가 다른 셈", count({ rows: [{ label: line("조건 없이"), total: line("43개"), hit: line("22번") }] }), /몇 개 가운데 몇 개/],
  ["너무 많아 그리지 못하는 셈", count({ rows: [{ label: line("조건 없이"), total: line("430개"), hit: line("22개") }] }), /몇 개 가운데 몇 개/],
  ["모르는 증거", { kind: "photo", env: line("맥") }, /모르는 증거입니다: photo/],
  ["증거가 없는 안쪽 장", undefined, /2번 카드: 증거가 없습니다/],
  ["안쪽 장에 놓인 순서", { kind: "steps", steps: [line("하나"), line("둘")] }, /마지막 장에만/],
]) test(`${name}은 막는다`, () => assert.match(problemsOf(evidence === undefined ? null : evidence), expected));

test("장수, 표지 그림, 마지막 장의 안내, 재료, 색을 확인한다", () => {
  const { cards } = story().instagram[0];
  assert.match(problemsOf(terminal(), { cards: [...cards.slice(0, 4), cards.at(-1)] }), /5장입니다. 6~8장/);
  assert.match(problemsOf(terminal(), { cards: [{ ...cards[0], image: undefined }, ...cards.slice(1)] }), /표지 그림/);
  assert.match(problemsOf(terminal(), { cards: [...cards.slice(0, -1), cards[1]] }), /마지막 장에는 글에만 있는 것/);
  assert.match(problemsOf(terminal(), { look: "chalk" }), /모르는 재료입니다: chalk/);
  assert.match(problemsOf(terminal(), { colors: { base: "green", alert: "#D4332E" } }), /색은 #/);
  assert.match(problemsOf(terminal(), { colors: undefined }), /색은 #/);
  assert.match(problemsOf(terminal(), { colors: { base: "#047F4C", alert: "#D4332E", cover: "navy" } }), /색은 #/);
});

test("저장된 출력에 든 개인 경로와 내부 주소는 막고, 컨테이너의 경로는 둔다", () => {
  for (const bad of ["at /Users/someone/work", "/home/someone/.cache", "http://192.168.0.4:3000", "100.101.2.3"]) assert.match(problemsOf(terminal(), {}, { lines: [bad, ...LINES] }), /개인 경로나 내부 주소/, bad);
  assert.equal(problemsOf(terminal(), {}, { lines: ["Clearing cache at: /tmp/lab/home/.cache/uv", ...LINES] }), "");
});

test("안내 줄로 적은 것도 출력에 있어야 한다", () => {
  assert.match(problemsOf(terminal(), {}, { labels: ["== 없는 줄"] }), /출력에 없는 안내 줄입니다: == 없는 줄/);
});
