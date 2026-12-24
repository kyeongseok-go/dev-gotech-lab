/**
 * 숫자 도판 판정 — 막대가 문장의 뜻을 뒤집지 않는다. 화면 없이 순수 함수만 검사한다.
 * 기본은 plain(큰 숫자만)이고, 몫·감소·배수가 분명한 꼴만 막대가 된다. 예문은 독립 검토(2026-12-23)에서 나온 것이다.
 */
import { expect, test } from "@playwright/test";
import type { NumberKind } from "../src/components/card-news/number-kind";
import { findNumbers } from "../src/components/card-news/numbers";
import { buildStory, findFlow } from "../src/components/card-news/story";
import { toCardView, type CardNewsItem } from "../src/lib/card-news";

const pairs = (sentence: string) => findNumbers([sentence]).map((f): [string, NumberKind] => [f.value, f.kind]);
const story = (summary: string, title = "제목") =>
  buildStory(
    toCardView({
      id: 1, slug: "x", title, summary, content: "", category: "news", image_url: null,
      external_link: "https://acme.dev/x", tags: [], created_at: "2026-12-23", span: "",
    } satisfies CardNewsItem),
  );
const DRAWN = ["shares", "multiple", "bars", "flow"];

/** 막대·화살표를 그리면 안 되는 문장과, 그때 크게 보여 줄 값 */
const PLAIN: [group: string, sentence: string, values: string[]][] = [
  ["오른 폭", "가격이 45% 올랐다.", ["45%"]],
  ["오른 폭", "트래픽이 80% 폭증했다.", ["80%"]],
  ["오른 폭", "매출은 전년 대비 20% 성장했다.", ["20%"]],
  ["오른 폭", "정확도가 10% 향상됐다.", ["10%"]],
  ["오른 폭", "시장 점유율이 5% 상승했다.", ["5%"]],
  ["오른 폭", "Prices are up 12% this year.", ["12%"]],
  ["오른 폭", "Costs rose 40% last quarter.", ["40%"]],
  ["비율 값", "관세 25%를 부과한다.", ["25%"]],
  ["비율 값", "연 4.5% 금리를 준다.", ["4.5%"]],
  ["비율 값", "이용자 70%가 낮은 품질에 불만을 표했다.", ["70%"]],
  ["바뀐 값", "오류율을 5%에서 2%로 낮췄다.", ["5%", "2%"]],
  ["바뀐 값", "수수료를 30%에서 15%로 인하한다.", ["30%", "15%"]],
  ["바뀐 값", "비중을 30%에서 15%로 줄였다.", ["30%", "15%"]],
  ["바뀐 값", "Latency dropped to 20% of the old value.", ["20%"]],
  ["바뀐 값", "The error rate was reduced to 20%.", ["20%"]],
  ["%p", "금리는 0.5%p 인하됐다.", ["0.5%p"]],
  ["%p", "지지율이 3%포인트 하락했다.", ["3%포인트"]],
  ["음수", "영업이익률은 −12% 하락했다.", ["−12%"]],
  ["음수", "주가는 -30% 하락했다.", ["-30%"]],
  ["거꾸로 배수", "비용이 3배 저렴해졌다.", ["3배"]],
  ["거꾸로 배수", "처리 속도가 3배 느려졌다.", ["3배"]],
  ["거꾸로 배수", "모델이 4배 작아졌다.", ["4배"]],
  ["거꾸로 배수", "지연이 2배 낮아졌다.", ["2배"]],
  ["거꾸로 배수", "It is 3x cheaper.", ["3x"]],
  ["부정", "전체 코드의 30%를 AI가 작성하지만 버그는 줄지 않았다.", ["30%"]],
  ["부정", "비용이 30% 줄지 않았다.", ["30%"]],
  ["겉보기", "실패율이 60% 줄어든 것처럼 보이지만 측정 방식이 바뀌었다.", ["60%"]],
  ["겉보기", "비용이 30% 줄어든 듯하다.", ["30%"]],
  ["대신", "30% 할인 대신 정가로 판다.", ["30%"]],
  ["과장", "전력이 40% 줄었다는 말은 과장이다.", ["40%"]],
  ["부정", "인력 20% 감소 없이 해냈다.", ["20%"]],
  ["부정", "직원의 30%를 감원할 것이라고 일부 매체가 보도했지만, 회사 측은 이는 사실이 아니며 계획한 적도 없다고 밝혔다.", ["30%"]],
  ["부정", "Acme denied that 30% of staff would leave.", ["30%"]],
  ["철회", "업무의 80%를 AI 에이전트에게 맡기겠다고 했던 방침을 전면 철회했다.", ["80%"]],
  ["계획", "내년까지 비용을 40% 절감할 계획이다.", ["40%"]],
  ["계획", "The company plans to cut costs by 40%.", ["40%"]],
  ["전망", "수요의 60%가 아시아에서 나올 전망이다.", ["60%"]],
  ["전망", "속도가 3배 빨라질 것으로 예상된다.", ["3배"]],
  ["요구", "정부는 가격을 20% 인하하라고 요구했다.", ["20%"]],
];

for (const [group, sentence, values] of PLAIN) {
  test(`막대 없음 · ${group}: ${sentence}`, () => {
    expect(pairs(sentence)).toEqual(values.map((v) => [v, "plain"]));
    const kinds = story(`Acme가 오늘 블로그에서 소식을 알렸다고 한다. ${sentence}`).map((s) => s.figure?.kind);
    for (const kind of DRAWN) expect(kinds).not.toContain(kind);
  });
}

/** 꼴이 분명해 막대를 그리는 문장 */
const DRAW: [sentence: string, value: string, kind: NumberKind][] = [
  ["대기업 중 80%가 시험했다.", "80%", "share"],
  ["전체 코드의 30%를 AI가 작성했다.", "30%", "share"],
  ["신규 앱 중 35% 가 노코드로 만들어졌다.", "35%", "share"],
  ["시장 점유율 35%로 1위에 올랐다.", "35%", "share"],
  ["80% of developers use it.", "80%", "share"],
  ["배포 시간이 90% 단축됐다.", "90%", "cut"],
  ["손실 폭이 40% 축소됐다.", "40%", "cut"],
  ["새 모델은 토큰을 30% 덜 쓴다.", "30%", "cut"],
  ["요금을 20% 할인한다.", "20%", "cut"],
  ["It uses 30% less memory.", "30%", "cut"],
  ["We reduced build time by 40%.", "40%", "cut"],
  ["처리 속도가 3배 빨라졌다.", "3배", "multiple"],
  ["It is 3x faster.", "3x", "multiple"],
];
for (const [sentence, value, kind] of DRAW) {
  test(`막대 있음 · ${kind}: ${sentence}`, () => {
    expect(pairs(sentence)).toContainEqual([value, kind]);
  });
}

test("부인·철회가 다른 문장이나 제목에 있어도 막대를 그리지 않는다", () => {
  for (const denial of ["회사는 보도를 부인했다.", "이후 계획을 철회했다."]) {
    expect(findNumbers(["직원의 30%를 줄였다는 소식이 나왔다.", denial]).map((f) => f.kind)).toEqual(["plain"]);
  }
  const kinds = story("전체 코드의 30%를 AI가 작성했다고 한다. 값은 1 → 2 → 3 순이다.", "Acme, 보도 부인").map((s) => s.figure?.kind);
  for (const kind of DRAWN) expect(kinds).not.toContain(kind);
});

test("부정이 든 문장은 숫자 옆 구절을 자르지 않아 '아니다'가 함께 보인다", () => {
  const sentence = "Acme가 전체 직원의 30%를 감원할 것이라고 일부 매체가 여러 차례에 걸쳐 보도했지만, 회사 측은 이는 사실이 아니며 검토한 적도 없다고 거듭 밝혔다.";
  const [fact] = findNumbers([sentence]);
  expect(`${fact.before}${fact.value}${fact.after}`).toBe(sentence);
});

test("범위로 적힌 값의 뒤쪽만 떼어 내지 않는다", () => {
  for (const text of ["비용이 10~20% 줄었다.", "비용이 10-20% 줄었다.", "비용이 10–20% 줄었다."]) expect(pairs(text)).toEqual([]);
});

test("몫과 감소를 한 도판에 섞지 않는다", () => {
  const slides = story("팀 중 80%가 도구를 쓰기 시작했다고 Acme가 밝혔다. 빌드 시간은 35% 줄었다.");
  expect(slides.find((s) => s.key === "numbers")?.figure).toMatchObject({ kind: "shares", rows: [{ value: "80%", cut: false }] });
});

test("계획·협상 중인 변화는 화살표로 그리지 않는다", () => {
  expect(findFlow("적용일을 2026.8.2 → 2027.12.2 로 연기하는 게 핵심.")).toBeNull();
  expect(findFlow("요금을 $5 → $3 로 내릴 계획이다.")).toBeNull();
  expect(findFlow("기본값을 20 → 40 으로 바꿨다.")).toMatchObject({ kind: "flow", steps: ["20", "40"] });
});
