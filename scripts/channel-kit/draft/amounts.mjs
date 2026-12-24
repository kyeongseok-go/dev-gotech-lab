/** 한국어 글에서 숫자와 단위를 뽑아 견준다. '아홉 단계'와 '9단계', '두 배'와 '2배'를 같은 값으로 본다. */

const NUMBER = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?";
const LARGE = { 십: 10, 백: 100, 천: 1e3, 만: 1e4, 억: 1e8, 조: 1e12 };
/** 서로 바꿔 쓰면 뜻이 달라지는 단위. 여기에 없는 것(개, 명, 종, 단계 …)은 세는 말로 보고 가리지 않는다 */
const UNITS = [
  ["%p", /^(?:%p|%포인트|퍼센트포인트)/], ["%", /^(?:%|퍼센트|프로(?![가-힣]))/], ["달러", /^달러/], ["원", /^원(?![문본인격래])/], ["유로", /^유로/], ["배", /^배(?![포경치열터속달])/], ["위", /^위(?![원치한해험])/],
  ["ms", /^(?:ms\b|밀리초)/], ["개월", /^(?:개월|달(?!러))/], ["년", /^년/], ["월", /^월/], ["주", /^주(?![요장문소])/], ["일", /^일(?![반부정본])/], ["시간", /^시간/], ["시", /^시(?![작장리])/], ["분", /^분(?![기야석의산])/], ["초", /^(?:초(?![기반])|s\b)/],
  ...["KB", "MB", "GB", "TB"].map((unit) => [unit, new RegExp(`^${unit}(?![A-Za-z])`)]),
];
/** '한'은 '하나의'라는 뜻으로도 흔히 쓰여 값으로 보지 않는다 */
const NATIVE = { 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
const COUNTED = new RegExp(`(?<![가-힣])(${Object.keys(NATIVE).join("|")}) ?(배|가지|개월|개|명|번|곳|달|시간|살|대|장|종류|종|건|차례|단계|회사|사람|모델|기능|팀|쪽|군데|편|줄)`, "g");
const FIXED = [[/절반|반값/g, 50, "%"], [/이틀/g, 2, "일"], [/사흘/g, 3, "일"], [/나흘/g, 4, "일"], [/일주일/g, 1, "주"]];

const unitAt = (text) => UNITS.find(([, pattern]) => pattern.test(text.trimStart()))?.[0] ?? "";

/** '3만 9천', '1억 5000만'처럼 숫자 뒤에 붙은 자릿수까지 읽는다 */
function scaled(text, start, value) {
  const m = text.slice(start).match(/^ ?([십백천]?[만억조]|[십백천])/);
  if (!m) return { value, end: start };
  const size = [...m[1]].reduce((sum, letter) => sum * LARGE[letter], value);
  const end = start + m[0].length;
  const more = text.slice(end).match(new RegExp(`^ ?(${NUMBER})(?=[십백천만억])`));
  if (!more) return { value: size, end };
  const rest = scaled(text, end + more[0].length, Number(more[1].replaceAll(",", "")));
  return rest.value < size ? { value: size + rest.value, end: rest.end } : { value: size, end };
}

export function amountsIn(text) {
  const found = FIXED.flatMap(([pattern, value, unit]) => [...text.matchAll(pattern)].map((m) => ({ value, unit, start: m.index, end: m.index + m[0].length, shown: m[0] })));
  let last = 0;
  for (const m of text.matchAll(new RegExp(`(\\$)?(${NUMBER})`, "g"))) {
    if (m.index < last) continue; // '3만 9천'의 9는 이미 읽었다
    const { value, end } = scaled(text, m.index + m[0].length, Number(m[2].replaceAll(",", "")));
    const unit = m[1] ? "달러" : unitAt(text.slice(end));
    found.push({ value, unit, start: m.index, end, shown: `${text.slice(m.index, end)}${unit && !m[1] ? unit : ""}` });
    last = end;
  }
  return [...found, ...[...text.matchAll(COUNTED)].map((m) => ({ value: NATIVE[m[1]], unit: unitAt(m[2]), start: m.index, end: m.index + m[0].length, shown: m[0] }))];
}

const isSame = (a, b) => a.value === b.value && a.unit === b.unit;
/** said 에 있는데 evidence 에는 없는 값 */
export const missing = (said, evidence) => amountsIn(said).filter((a) => !amountsIn(evidence).some((b) => isSame(a, b)));

const ROUGH_BEFORE = /(?:약|최대|최소|거의|대략|~)\s*\$?$/;
/** '3000+', '3000개+' 는 이상이라는 뜻이지만 'Next.js 15 + Turbopack' 의 더하기표는 이름을 잇는다 */
const ROUGH_AFTER = /^(?:\s*[가-힣%]{0,3}\s?(?:이상|이하|미만|초과|가량|정도|안팎|남짓|넘|를 넘|을 넘)|[가-힣%]{0,3}\+)/;
const SAYS_ROUGH = /약 |최대|최소|거의|대략|이상|이하|미만|초과|가량|정도|안팎|남짓|넘|까지|쯤|가까이/;
/** 근거에서는 '최대', '이상'이 붙은 값인데 딱 그 값처럼 말한 것 */
export const roughLost = (said, evidence) =>
  SAYS_ROUGH.test(said) ? [] : amountsIn(said).filter((a) => {
    const same = amountsIn(evidence).filter((b) => isSame(a, b));
    return same.length > 0 && same.every((b) => ROUGH_BEFORE.test(evidence.slice(0, b.start)) || ROUGH_AFTER.test(evidence.slice(b.end)));
  });
