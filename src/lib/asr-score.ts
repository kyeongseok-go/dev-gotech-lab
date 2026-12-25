/**
 * TinyASR 해설 글의 채점 계산. 같은 받아쓰기라도 무엇을 틀린 것으로 칠지에 따라 글자 오류율이 달라진다.
 * 규칙은 결과를 보기 전에 정한 것이고, 실험에 쓴 채점 코드와 같은 답을 내는지 e2e/tinyasr.spec.ts 가 견준다.
 */
export interface Rules {
  /** 띄어쓰기도 한 글자로 센다 */
  spaces: boolean;
  /** 괄호 속 로마자를 빼지 않는다 */
  romans: boolean;
  /** "이백만"과 "200만"을 다르게 본다 */
  digits: boolean;
}

export interface Cell {
  /** 정답의 글자. 없으면 받아쓴 쪽이 더 쓴 글자다 */
  truth: string | null;
  /** 받아쓴 글자. 없으면 빠뜨린 글자다 */
  heard: string | null;
}

const DIGITS = ["영", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
const PLACES = ["", "십", "백", "천"];
const GROUPS = ["", "만", "억", "조"];
const TENS = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"];
const COUNTING = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"];
const ONES = ["", "하나", "둘", "셋", "넷", ...COUNTING.slice(5)];
const UNITS: Readonly<Record<string, string>> = { "%": "퍼센트", km: "킬로미터", cm: "센티미터", mm: "밀리미터", mi: "마일" };
const UNIT_AFTER_DIGIT = /(\d)\s*(%|km|cm|mm|mi)(?![a-z])/gi;
const NUMBER = /\d+(?:,\d{3})*(?:\.\d+)?/g;
/** 숫자를 읽는 법이 여럿일 때 가장 덜 틀리는 쪽을 찾는 횟수 */
const SWEEPS = 3;

/** 네 자리씩 끊어 한자어로 읽는다. 2017 → 이천십칠 */
function readSino(value: number): string {
  if (value === 0) return DIGITS[0];
  const digits = String(value);
  return digits.split("").map((digit, i) => {
    const place = digits.length - 1 - i;
    const inGroup = digits.slice(Math.max(0, digits.length - (Math.floor(place / 4) + 1) * 4), digits.length - Math.floor(place / 4) * 4);
    const group = place % 4 === 0 && Number(inGroup) > 0 ? GROUPS[place / 4] : "";
    if (digit === "0") return group;
    return (digit === "1" && place % 4 > 0 ? "" : DIGITS[Number(digit)]) + PLACES[place % 4] + group;
  }).join("");
}

/** 한 숫자를 읽는 여러 방법: 한자어, 한 자리씩, 고유어 */
export function readingsOf(token: string): readonly string[] {
  const [whole, fraction] = token.replaceAll(",", "").split(".");
  const value = Number(whole);
  const spell = (zero: string) => [...whole].map((digit) => (digit === "0" ? zero : DIGITS[Number(digit)])).join("");
  const tail = fraction === undefined ? "" : `점${[...fraction].map((digit) => DIGITS[Number(digit)]).join("")}`;
  const read = [readSino(value), spell("공"), spell("영")].map((text) => text + tail);
  if (fraction !== undefined || value < 1 || value > 99) return [...new Set(read)];
  const [tens, ones] = [Math.floor(value / 10), value % 10];
  return [...new Set([...read, (value === 20 ? "스무" : TENS[tens]) + COUNTING[ones], TENS[tens] + ONES[ones]])];
}

function clean(text: string, keepsSpaces: boolean): string {
  const bare = text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "");
  return keepsSpaces ? bare.replace(/\s+/g, " ").trim() : bare.replace(/\s+/g, "");
}

/** 로마자만 든 괄호를 뺀다. 숫자나 한글이 든 괄호는 읽었을 수 있어 남긴다 */
const dropRomans = (text: string) => text.replace(/\([^)]*\)/g, (part) => (/[A-Za-zÀ-ɏ]/.test(part) && !/[가-힣\d]/.test(part) ? "" : part));

/** 정답과 받아쓴 글을 글자끼리 짝짓는다. 다른 칸의 수가 틀린 글자 수다 */
function align(truth: string, heard: string): readonly Cell[] {
  const [a, b] = [[...truth], [...heard]];
  const cost = a.reduce<number[][]>((rows, char, i) => {
    const above = rows[i];
    return [...rows, b.reduce<number[]>((row, other, j) => [...row, Math.min(above[j + 1] + 1, row[j] + 1, above[j] + (char === other ? 0 : 1))], [i + 1])];
  }, [Array.from({ length: b.length + 1 }, (_, j) => j)]);
  const cells: Cell[] = [];
  let [i, j] = [a.length, b.length];
  while (i > 0 || j > 0) {
    const here = cost[i][j];
    if (i > 0 && j > 0 && here === cost[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) cells.push({ truth: a[--i], heard: b[--j] });
    else if (i > 0 && here === cost[i - 1][j] + 1) cells.push({ truth: a[--i], heard: null });
    else cells.push({ truth: null, heard: b[--j] });
  }
  return cells.reverse();
}

export const isWrong = ({ truth, heard }: Cell) => truth !== heard;
export const errorsIn = (cells: readonly Cell[]) => cells.filter(isWrong).length;
export const lengthOf = (cells: readonly Cell[]) => cells.filter(({ truth }) => truth !== null).length;

/** 규칙대로 다듬어 짝지은 칸들 */
export function grade(truth: string, heard: string, rules: Rules): readonly Cell[] {
  const [a, b] = rules.romans ? [truth, heard] : [dropRomans(truth), dropRomans(heard)];
  if (rules.digits) return align(clean(a, rules.spaces), clean(b, rules.spaces));
  const sides = [a, b].map((text) => {
    const spelled = text.replace(UNIT_AFTER_DIGIT, (_, digit: string, unit: string) => digit + UNITS[unit.toLowerCase()]);
    return { parts: spelled.split(NUMBER), numbers: (spelled.match(NUMBER) ?? []).map(readingsOf) };
  });
  const fill = (side: number, picks: readonly number[]) => clean(sides[side].parts.map((part, i) => part + (sides[side].numbers[i]?.[picks[i]] ?? "")).join(""), rules.spaces);
  let picks = sides.map(({ numbers }) => numbers.map(() => 0));
  let best = align(fill(0, picks[0]), fill(1, picks[1]));
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    for (const [side, { numbers }] of sides.entries()) for (const [slot, readings] of numbers.entries()) for (const option of readings.keys()) {
      const tried = picks.map((row, s) => (s === side ? row.map((pick, i) => (i === slot ? option : pick)) : row));
      const cells = align(fill(0, tried[0]), fill(1, tried[1]));
      if (errorsIn(cells) < errorsIn(best)) [best, picks] = [cells, tried];
    }
  }
  return best;
}
