/**
 * "AI 알고 쓰기" 둘째 글의 도판(TokenSplitLab) 계산.
 * 토큰 표는 scripts/token-split/count.py 가 tiktoken 으로 세어 만든 것을 그대로 쓴다. 여기서는 다시 세지 않는다.
 */
import { MEASURED } from "./token-split-data";

/** 글자로 읽히는 토막은 문자열, 글자 중간에서 갈린 토막은 바이트(16진수) */
export type RawPiece = string | { readonly hex: string };

export interface Measured {
  text: string;
  /** 띄어쓰기와 문장부호를 넣어 센 글자 수 */
  chars: number;
  tokens: number;
  pieces: readonly RawPiece[];
}

export interface Sample {
  id: string;
  /** 단추에 적는 말 */
  label: string;
  ko: Measured;
  /** 같은 뜻으로 옮긴 영어 문장. 두지 않은 예문도 있다 */
  en?: Measured;
}

/** 한 글자의 바이트 가운데 이 토막에 든 몫. 0 은 글자의 처음, 1 은 끝 */
export interface Slice {
  char: string;
  from: number;
  to: number;
}

/** 화면에 그리는 토막 하나 */
export interface Chip {
  /** 띄어쓰기가 토막 앞에 붙어 있다 */
  lead: boolean;
  /** 글자로 읽히는 토막의 글자(띄어쓰기는 뺀다). 띄어쓰기뿐이면 빈 문자열 */
  text?: string;
  /** 글자 중간에서 갈린 토막에만 있다 */
  slices?: readonly Slice[];
  /** 소리 내어 읽을 때의 말 */
  spoken: string;
}

export const SAMPLES: readonly Sample[] = MEASURED.samples;
export const DEFAULT_ID = "capital";
const ALL: readonly Measured[] = SAMPLES.flatMap(({ ko, en }) => (en ? [ko, en] : [ko]));
/** 막대의 끝. 글자 수와 토큰 수를 같은 자로 잰다 */
export const BAR_MAX = Math.max(...ALL.map(({ chars }) => chars));

const [, MONTH, DAY] = MEASURED.date.split("-").map(Number);
export const LAB_NOTE = `OpenAI가 만든 도구 ${MEASURED.tool}의 ${MEASURED.encoding} 인코딩으로 ${MEASURED.date.slice(0, 4)}년 ${MONTH}월 ${DAY}일에 센 값이에요. 다른 회사나 다른 모델에서는 숫자가 달라질 수 있어요. 글자 수에는 띄어쓰기와 문장부호가 들어 있고, 영어 문장은 제가 옮긴 것이라 다르게 옮기면 숫자도 달라져요.`;

export function sampleById(id: string): Sample {
  const found = SAMPLES.find((sample) => sample.id === id);
  if (!found) throw new Error(`표에 없는 예문입니다: ${id}`);
  return found;
}

const SPACE = " ";
const encoder = new TextEncoder();
const bytesOf = (hex: string): number[] => (hex.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16));

function sideName({ from, to }: Slice): string {
  if (from === 0) return "앞쪽";
  return to === 1 ? "뒤쪽" : "가운데";
}

const textChip = (piece: string): Chip => {
  const lead = piece.startsWith(SPACE);
  const text = lead ? piece.slice(1) : piece;
  return { lead, text, spoken: text || "띄어쓰기" };
};

/** 이어진 바이트 토막들을 한데 모아 글자로 읽고, 토막마다 어느 글자의 어느 쪽인지 나눈다 */
function byteChips(hexes: readonly string[]): Chip[] {
  const sizes = hexes.map((hex) => bytesOf(hex).length);
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(hexes.flatMap(bytesOf)));
  let at = 0;
  const spans = [...decoded].map((char) => {
    const start = at;
    at += encoder.encode(char).length;
    return { char, start, end: at };
  });
  let begin = 0;
  return sizes.map((size) => {
    const end = begin + size;
    const inside = spans.filter((span) => span.start < end && span.end > begin);
    const slices = inside.filter(({ char }) => char !== SPACE).map(({ char, start, end: charEnd }) => ({
      char,
      from: (Math.max(begin, start) - start) / (charEnd - start),
      to: (Math.min(end, charEnd) - start) / (charEnd - start),
    }));
    begin = end;
    return { lead: inside.some(({ char }) => char === SPACE), slices, spoken: slices.map((slice) => `${slice.char}의 ${sideName(slice)}`).join(", ") };
  });
}

/** 세어 둔 토막을 화면에 그릴 모양으로 바꾼다 */
export function chipsOf({ pieces }: Measured): Chip[] {
  const chips: Chip[] = [];
  let run: string[] = [];
  for (const piece of pieces) {
    if (typeof piece !== "string") {
      run = [...run, piece.hex];
      continue;
    }
    if (run.length > 0) chips.push(...byteChips(run));
    run = [];
    chips.push(textChip(piece));
  }
  return run.length > 0 ? [...chips, ...byteChips(run)] : chips;
}

/** 토큰 둘 이상에 걸친 글자들 */
export function splitChars(measured: Measured): string[] {
  const chars = chipsOf(measured).flatMap(({ slices = [] }) => slices.filter(({ from, to }) => from > 0 || to < 1).map(({ char }) => char));
  return [...new Set(chars)];
}

export const pieceWords = (measured: Measured): string => chipsOf(measured).map(({ spoken }) => spoken).join(", ");
export const countLine = ({ chars, tokens }: Measured): string => `글자 ${chars} · 토큰 ${tokens}`;

function compareTokens(ko: Measured, en: Measured): string {
  const gap = ko.tokens - en.tokens;
  if (gap === 0) return "토큰 수는 같아요.";
  return `토큰은 한국어 쪽이 ${Math.abs(gap)}개 더 ${gap > 0 ? "많아요" : "적어요"}.`;
}

/** 고른 예문을 말로 풀어 준다. 세어 둔 숫자만 말한다 */
export function explain({ ko, en }: Sample, withEnglish: boolean): string {
  const first = `이 예문은 글자로 세면 ${ko.chars}개, 토큰으로 세면 ${ko.tokens}개예요.`;
  if (!withEnglish) return first;
  if (!en) return `${first} 이 예문에는 견줄 영어 문장을 두지 않았어요.`;
  return `${first} 같은 뜻으로 옮긴 영어 문장은 글자 ${en.chars}개, 토큰 ${en.tokens}개예요. ${compareTokens(ko, en)}`;
}

/** 글자를 가른 그림이 무엇을 나타내는지. 갈린 글자가 없으면 비어 있다 */
export function splitNote(chars: readonly string[]): string {
  if (chars.length === 0) return "";
  const names = chars.map((char) => `"${char}"`).join(", ");
  return `${names} 한 글자가 토큰 두 개에 걸쳐 있어요. 컴퓨터는 한글 한 글자를 바이트라는 숫자 세 개로 적는데, 그 숫자들 사이에서 갈린 거예요. 글자를 세로로 가른 그림은 이것을 나타낸 것이고, 실제로 글자 모양이 그렇게 잘리는 것은 아니에요.`;
}

export const TABLE_COLUMNS = ["예문", "글자", "토큰", "토막"] as const;
/** 도판을 그리지 못하는 곳(RSS 리더)에 싣는 표 */
export const tableRows = (): string[][] => ALL.map((one) => [one.text, String(one.chars), String(one.tokens), chipsOf(one).map(({ spoken }) => spoken).join(" / ")]);
