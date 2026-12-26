/** 증거 카드의 규칙. 위에는 증거, 아래에는 주장 한 줄과 말하듯 끊은 세 줄. 터미널과 설정에 보이는 줄은 원본 JSON 의 outputs 에 저장된 실제 출력에 있어야 한다. */

export const EVIDENCE = "evidence";
export const CUT = "…";
const COUNT = { min: 6, max: 8 };
const BARS = { min: 2, max: 3 };
const FONT_ROWS = 4;
/** 활자로 하나씩 그려 셀 수 있는 만큼 */
const COUNT_MAX = 60;
/** 주장 한 줄의 글자 수. 빈칸과 부호는 세지 않는다 */
const CLAIM = 11;
/** 바탕과 재료. draw/evidence-looks.mjs 에 같은 이름으로 있다 */
const LOOKS = ["parcel", "type"];
/** public/fonts 아래의 글꼴 파일만 쓴다 */
const FONT_FILE = /^[\w-]+\/[\w-]+\.woff2$/;
/** 공개 저장소에 올라가는 파일이라, 출력에 딸려 온 개인 경로와 내부 주소를 막는다. /tmp/lab/home 처럼 중간에 든 home 은 둔다 */
const PRIVATE = /(?<![\w.-])\/(?:Users|home)\/[\w.-]+|\b(?:10\.\d+|127\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d+\.\d+\b/;
const COLOR = /^#[0-9a-f]{6}$/i;

const isCommand = (line) => line.startsWith("$ ");
const versions = (text) => text.match(/\d+(?:\.\d+)+/g) ?? [];

/** "427.8MB" 를 수와 단위로 나눈다. 막대의 길이는 사람이 적지 않고 여기서 나온 수로 정한다 */
export function amountOf(text) {
  const [, digits, unit] = text.match(/^(\d[\d,]*(?:\.\d+)?)\s*(\D+)$/) ?? [];
  return digits ? { value: Number(digits.replaceAll(",", "")), unit: unit.trim() } : null;
}

/** "43개" 가운데 "22개" 를 수로 바꾼다. 하나도 없으면 "없음" 이라고 적는다 */
export function shareOf({ total, hit }) {
  const all = amountOf(total?.text ?? "");
  const some = hit?.text === "없음" ? { ...all, value: 0 } : amountOf(hit?.text ?? "");
  const isRight = all && some && all.unit === some.unit && [all, some].every((a) => Number.isInteger(a.value)) && some.value <= all.value && all.value <= COUNT_MAX;
  return isRight ? { total: all.value, hit: some.value } : null;
}

const syllables = (text) => (text.match(/[\p{L}\p{N}]/gu) ?? []).length;

function textProblems({ title, body }, { lines, sentences }) {
  const claim = (title?.text ?? "").split("\n");
  const count = (body?.text ?? "").split("\n").length;
  return [
    ...(claim.length === lines ? [] : [`주장이 ${claim.length}줄입니다. ${lines}줄이어야 합니다`]),
    ...claim.filter((line) => syllables(line) > CLAIM).map((line) => `주장이 ${syllables(line)}글자입니다. ${CLAIM}글자까지입니다: ${line}`),
    ...(count === sentences ? [] : [`글이 ${count}줄입니다. ${sentences}줄이어야 합니다`]),
  ];
}

/**
 * 보이는 줄들이 출력의 어디에 있는지 찾는다. 바로 이어진 줄이 아니면 그 사이에 …가 있어야 한다.
 * 명령(outputs 의 안내 줄 포함)의 처음부터 끝까지가 아니면 앞뒤에도 …가 있어야 한다. 맞는 자리가 없으면 null.
 * …로 다른 명령을 건너뛰었으면 다음 줄은 명령이어야 한다. 그러지 않으면 남의 결과가 앞 명령의 것처럼 보인다.
 */
export function placeOf(show, { lines, labels = [] }) {
  const isHead = (at) => isCommand(lines[at]) || labels.includes(lines[at]);
  const isEdge = (at) => at === 0 || at >= lines.length || isHead(at);
  const follow = (rest, at) => {
    if (!rest.length) return isEdge(at) ? [] : null;
    if (rest[0] === CUT) return jump(rest.slice(1), at + 1, isHead);
    if (lines[at] !== rest[0]) return null;
    const found = follow(rest.slice(1), at + 1);
    return found && [at, ...found];
  };
  /** …가 줄인 곳은 한 줄 이상이다 */
  const jump = (rest, from, isOther) => {
    if (!rest.length) return from <= lines.length ? [] : null;
    for (let at = from, isPassed = false; at < lines.length; at += 1) {
      isPassed ||= isOther(at - 1);
      if (isPassed && !isHead(at)) continue;
      const found = follow(rest, at);
      if (found) return found;
    }
    return null;
  };
  if (show[0] === CUT) return jump(show.slice(1), 1, () => false);
  for (let at = 0; at < lines.length; at += 1) {
    const isStart = isEdge(at) || isCommand(lines[at - 1]);
    const found = isStart ? follow(show, at) : null;
    if (found) return found;
  }
  return null;
}

function screenProblems({ kind, env, output, show = [], hot, file }, outputs) {
  const saved = outputs[output];
  if (!saved) return [`저장된 출력이 없습니다: ${output}`];
  const unknown = show.filter((line) => line !== CUT && !saved.lines.includes(line));
  if (unknown.length) return unknown.map((line) => `저장된 출력에 없는 줄입니다: ${line}`);
  const recorded = new Set(saved.lines.flatMap(versions));
  const place = placeOf(show, saved);
  const command = place && saved.lines.slice(0, place[0]).findLast(isCommand);
  return [
    ...(place?.length ? [] : ["보이는 줄의 차례가 출력과 다르거나, 줄인 곳을 …로 표시하지 않았습니다"]),
    ...(show.filter((line) => line === hot && line !== CUT).length === 1 ? [] : ["색으로 표시할 줄 하나를 hot 에 적어야 합니다"]),
    ...versions(env?.text ?? "").filter((v) => !recorded.has(v)).map((v) => `환경 표시에 출력에 기록이 없는 버전입니다: ${v}`),
    ...(kind === "config" && place && !command?.split(/[\s/]+/).includes(file) ? [`${file} 을 보여 준 명령이 출력에 없습니다`] : []),
  ];
}

function barsProblems({ rows = [], hot }) {
  const amounts = rows.map((row) => amountOf(row.value.text));
  return [
    ...(rows.length < BARS.min || rows.length > BARS.max ? [`막대가 ${rows.length}개입니다. ${BARS.min}~${BARS.max}개여야 합니다`] : []),
    ...(amounts.every((a) => a && a.unit === amounts[0].unit) && amounts.some((a) => a.value > 0) ? [] : ["막대의 값은 단위가 같은 숫자여야 합니다"]),
    ...(rows.filter((row) => row.label.text === hot).length === 1 ? [] : ["색으로 표시할 줄 하나를 hot 에 적어야 합니다"]),
  ];
}

const countProblems = ({ rows = [] }) => (rows.length && rows.length <= BARS.max && rows.every(shareOf) ? [] : [`몇 개 가운데 몇 개인지를 같은 단위로, ${COUNT_MAX}개까지 적습니다. 하나도 없으면 "없음"입니다`]);

/** 어느 글자가 물드는지는 사람이 marks 에 적고, 정말 그런지는 shoot.mjs 가 찍은 그림에서 확인한다 */
function fontProblems({ font = "", rows = [] }) {
  return [
    ...(FONT_FILE.test(font) ? [] : [`글꼴은 public/fonts 아래의 woff2 파일이어야 합니다: ${font}`]),
    ...(rows.length && rows.length <= FONT_ROWS ? [] : [`글꼴로 그릴 줄이 ${rows.length}개입니다. 1~${FONT_ROWS}개여야 합니다`]),
    ...rows.flatMap(({ line, marks }) => (Array.isArray(marks) ? marks.filter((mark) => !mark || !line.text.includes(mark)).map((mark) => `줄에 없는 낱말입니다: ${mark}`) : [`물들 낱말(marks)을 적지 않았습니다: ${line.text}`])),
  ];
}

const CHECKS = { terminal: screenProblems, config: screenProblems, bars: barsProblems, count: countProblems, font: fontProblems };

function cardProblems(card, outputs, isLast) {
  const { evidence, end, label } = card;
  const basic = [
    ...textProblems(card, { lines: 1, sentences: 3 }),
    ...(label?.text?.trim() || (end && evidence?.env) ? [] : ["무엇을 보여 주는지 알리는 증거의 이름(label)이 없습니다"]),
    ...(isLast && !end ? ["마지막 장에는 글에만 있는 것을 알려 주는 end 가 있어야 합니다"] : []),
  ];
  if (!evidence) return [...basic, "증거가 없습니다"];
  if (evidence.kind === "steps") return [...basic, ...(isLast ? [] : ["순서(steps)는 증거가 아니라서 마지막 장에만 둡니다"]), ...(evidence.steps?.length ? [] : ["순서가 비어 있습니다"])];
  if (!Object.hasOwn(CHECKS, evidence.kind)) return [...basic, `모르는 증거입니다: ${evidence.kind}`];
  return [...basic, ...(evidence.env?.text?.trim() ? [] : ["어디서 돌린 무엇인지(env)가 없습니다"]), ...CHECKS[evidence.kind](evidence, outputs)];
}

const outputProblems = ([id, { lines, labels = [] }]) => [
  ...lines.filter((line) => PRIVATE.test(line)).map((line) => `출력 ${id}: 개인 경로나 내부 주소가 있습니다: ${line}`),
  ...labels.filter((line) => !lines.includes(line)).map((line) => `출력 ${id}: 출력에 없는 안내 줄입니다: ${line}`),
];

function setProblems({ cards, colors, look }, outputs) {
  const [cover, ...inner] = cards;
  return [
    ...(cards.length < COUNT.min || cards.length > COUNT.max ? [`${cards.length}장입니다. ${COUNT.min}~${COUNT.max}장이어야 합니다`] : []),
    ...(LOOKS.includes(look) ? [] : [`모르는 재료입니다: ${look}`]),
    ...([colors?.base, colors?.alert, colors?.cover ?? "#000000"].every((c) => COLOR.test(c)) ? [] : ["바탕과 강조의 색은 #RRGGBB 로 적습니다"]),
    ...(cover?.image || cover?.post_cover ? [] : ["1번 카드: 표지 그림(image 나 post_cover)이 없습니다"]),
    ...textProblems(cover ?? {}, { lines: 2, sentences: 1 }).map((p) => `1번 카드: ${p}`),
    ...(cover?.letters ? fontProblems({ font: cover.letters.font, rows: [cover.letters] }).map((p) => `1번 카드: ${p}`) : []),
    ...inner.flatMap((card, i) => cardProblems(card, outputs, i === inner.length - 1).map((p) => `${i + 2}번 카드: ${p}`)),
  ];
}

/** 증거 카드 묶음에만 거는 규칙. 다른 묶음뿐이면 아무 말도 하지 않는다 */
export function evidenceProblems({ instagram = [], outputs = {} }) {
  const sets = instagram.filter((set) => set.id === EVIDENCE);
  if (!sets.length) return [];
  return [...Object.entries(outputs).flatMap(outputProblems), ...sets.flatMap((set) => setProblems(set, outputs))].map((p) => `증거 카드 ${p}`);
}

/** 주장만 차례로. 카드를 보지 않고 이 줄들만 읽어도 이야기가 이어져야 한다 */
export const claimsOf = ({ instagram = [] }) => instagram.filter((set) => set.id === EVIDENCE).flatMap((set) => set.cards.map((card, i) => `${i + 1}. ${card.title.text.replace(/\n/g, " ")}`));
