/**
 * TypeScript 콘텐츠 매퍼 해설 글의 첫 도판. 가상 코드에서 찾은 오류가 원본의 몇 행 몇 열로 돌아가는지 셈한다.
 * 글자와 위치 짝은 실험(06-many-comments)에서 매퍼가 실제로 돌려준 값이고, 위치는 UTF-16 단위다.
 */
export const ORIGINAL = `# 문구 파일입니다.
# 담당: 화면팀
# 고친 뒤에는 화면을 직접 확인해 주세요.

[login]
# 첫 화면
title = "다시 만나서 반가워요"

# 단추
submit = "로그인"
submit = "들어가기"`;

export const VIRTUAL = `declare const messages: {
  readonly login: {
    readonly title: "다시 만나서 반가워요";
    readonly submit: "로그인";
    readonly submit: "들어가기";
  };
};
export default messages;`;

/** [가상 시작, 길이, 원본 시작] */
const PAIRS: readonly (readonly [number, number, number])[] = [[37, 5, 49], [59, 5, 63], [66, 13, 71], [94, 6, 91], [102, 5, 100], [122, 6, 106], [130, 6, 115]];
/** 두 번 적힌 submit 가운데 첫째 */
const FIRST_SUBMIT = 3;
/** 일부러 밀어 본 칸 수 */
const SHIFT = -12;

export interface Spot {
  line: number;
  column: number;
}

/** 글 속 위치를 1부터 세는 행과 열로 바꾼다 */
export function spotOf(text: string, offset: number): Spot {
  const before = text.slice(0, offset).split("\n");
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

export type PathId = "matched" | "none" | "atom" | "verbatim";

export interface Path {
  id: PathId;
  name: string;
  /** tsc 가 적은 자리. 거절되면 파일 맨 앞이다 */
  reported: Spot;
  /** 원본에서 밑줄이 그어진 글자 수. 0이면 원본에 그을 곳이 없다 */
  length: number;
  output: string;
  explain: string;
}

export const FOUND: Spot = spotOf(VIRTUAL, PAIRS[FIRST_SUBMIT][0]);
export const TRUE_SPOT: Spot = spotOf(ORIGINAL, PAIRS[FIRST_SUBMIT][2]);
const SHIFTED: Spot = spotOf(ORIGINAL, PAIRS[FIRST_SUBMIT][2] + SHIFT);
const DUPLICATE = "error TS2300: Duplicate identifier 'submit'.";
const at = ({ line, column }: Spot) => `messages.toml:${line}:${column}`;

export const PATHS: readonly Path[] = [
  { id: "matched", name: "맞는 짝", reported: TRUE_SPOT, length: 6, output: `${at(TRUE_SPOT)} - ${DUPLICATE}`, explain: "가상 코드 4행의 submit이 원본 10행으로 돌아왔어요. 두 번 적은 줄 가운데 앞의 것이에요." },
  { id: "none", name: "짝을 안 줌", reported: FOUND, length: 0, output: `${at(FOUND)} - ${DUPLICATE}\n  This location is in virtual code produced by the content mapper 'ko-messages-mapper@0.1.0' and has no corresponding location in the original file.`, explain: "파일 이름은 원본인데 줄 번호는 가상 코드의 것이에요. 그렇다는 안내가 붙지만, 원본 4행을 열면 빈 줄뿐이에요." },
  { id: "atom", name: "12칸 밀림, atom", reported: SHIFTED, length: 6, output: `${at(SHIFTED)} - ${DUPLICATE}`, explain: "7행의 환영 인사를 짚었어요. 위치가 틀렸다는 안내도 없어요." },
  { id: "verbatim", name: "12칸 밀림, verbatim", reported: { line: 1, column: 1 }, length: 0, output: "messages.toml:1:1 - error TS18073: The content mapper 'ko-messages-mapper' produced a verbatim mapping that does not match the original content (virtual offset 37, original offset 81).", explain: "두 곳의 글자를 견줘 보고 다르니까 거절했어요. 중복된 키는 알려 주지 않지만, 엉뚱한 줄로 보내지도 않아요." },
];

export interface Thread {
  from: number;
  /** null 이면 돌아갈 곳이 없어 가운데서 끊긴다 */
  to: number | null;
  isMain: boolean;
}

/** 가상 코드의 행에서 원본의 행으로 이은 실. 짝을 안 줬으면 줄 번호만 그대로 건너간다 */
export function threadsOf(id: PathId): readonly Thread[] {
  if (id === "none") return [{ from: FOUND.line, to: FOUND.line, isMain: true }];
  const shift = id === "matched" ? 0 : SHIFT;
  // 한 줄에 이름과 값, 짝이 두 개면 이름 쪽만 긋는다
  return [0, 1, FIRST_SUBMIT, 5].map((i) => {
    const [virtual, , original] = PAIRS[i];
    return { from: spotOf(VIRTUAL, virtual).line, to: id === "verbatim" ? null : spotOf(ORIGINAL, original + shift).line, isMain: i === FIRST_SUBMIT };
  });
}

/** 한 줄을 앞, 표시할 글자, 뒤로 나눈다 */
export function cut(line: string, { column }: Spot, length: number): readonly [string, string, string] {
  const start = column - 1;
  return [line.slice(0, start), line.slice(start, start + length), line.slice(start + length)];
}

export const inWords = ({ line, column }: Spot) => `${line}행 ${column}열`;
export const PATH_NOTE = "TypeScript 7.1.2에서 직접 돌린 결과예요. 12칸은 제가 일부러 민 값이에요. 파일 경로는 줄였어요. 거절된 경우를 빼면 같은 원인의 오류가 두 줄씩 더 나와요.";
export const PATH_COLUMNS = ["위치 짝", "tsc가 적은 자리", "결과"];
export const pathRow = ({ id, name, reported, explain }: Path) => [name, id === "verbatim" ? `${inWords(reported)}, 거절` : inWords(reported), explain];
