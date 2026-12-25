/**
 * TypeScript 콘텐츠 매퍼 해설 글의 둘째 도판. 글자 세는 단위를 일부러 착각한 매퍼로 돌린 열두 가지 결과다.
 * 열두 칸 모두 실험 출력(24-unit-matrix-pretty)에서 옮겼다. 셈하는 것은 첫 줄의 칸 수뿐이다.
 */
export type FileId = "english" | "korean" | "comment";
export type MixId = "says8" | "says16";
export type KindId = "verbatim" | "atom";
export type Outcome = "right" | "refused" | "wrong";

export interface UnitFile {
  id: FileId;
  name: string;
  firstLine: string;
  /** 키를 두 번 적은 줄 */
  line: { number: number; text: string };
}

export const FILES: readonly UnitFile[] = [
  { id: "english", name: "주석도 문구도 영어", firstLine: "# strings for the cart screen", line: { number: 8, text: 'submit = "Log in"' } },
  { id: "korean", name: "주석도 문구도 한글", firstLine: "# 장바구니 화면에 나오는 문구", line: { number: 8, text: 'submit = "로그인"' } },
  { id: "comment", name: "주석만 한글", firstLine: "# 결제 문구", line: { number: 7, text: 'submit = "Log in"' } },
];

export const MIXES: readonly { id: MixId; says: string; counts: string }[] = [
  { id: "says8", says: "UTF-8", counts: "UTF-16" },
  { id: "says16", says: "UTF-16", counts: "UTF-8" },
];
export const KINDS: readonly KindId[] = ["verbatim", "atom"];
export const OUTCOMES: Readonly<Record<Outcome, string>> = { right: "맞음", refused: "거절", wrong: "틀림" };

export interface Trial {
  key: string;
  file: UnitFile;
  mix: (typeof MIXES)[number];
  kind: KindId;
  outcome: Outcome;
  /** tsc 가 원본에 짚은 열. 거절되면 null */
  column: number | null;
  output: string;
  explain: string;
}

const DUPLICATE = "error TS2300: Duplicate identifier 'submit'.";
const INVALID = "messages.toml:1:1 - error TS18069: The content mapper 'ko-messages-mapper' failed to transform this file.\n  The content mapper returned an invalid transform response.";
const MISMATCH = "messages.toml:1:1 - error TS18073: The content mapper 'ko-messages-mapper' produced a verbatim mapping that does not match the original content (virtual offset 37, original offset 25).";

type Result = Pick<Trial, "outcome" | "column" | "output" | "explain">;
const refused = (output: string, explain: string): Result => ({ outcome: "refused", column: null, output, explain });

function resultOf({ id }: UnitFile, mix: MixId, kind: KindId): Result {
  if (id === "english") return { outcome: "right", column: 1, output: `messages.toml:8:1 - ${DUPLICATE}`, explain: "이 파일은 모든 글자가 어느 단위로 세도 한 칸이에요. 버그가 있는데도 맞는 자리를 짚어서 눈치챌 수 없어요." };
  if (mix === "says8") return refused(INVALID, "한글 한 글자의 바이트 가운데를 가리키는 위치가 있어서 파일 전체를 거절했어요.");
  if (id === "korean") return refused(INVALID, "실제보다 크게 세는 바람에 파일 끝을 넘는 위치가 나왔고, 파일 전체를 거절했어요.");
  if (kind === "verbatim") return refused(MISMATCH, "가리킨 곳의 글자가 가상 코드와 다르다며 거절했어요.");
  return { outcome: "wrong", column: 9, output: `messages.toml:7:9 - ${DUPLICATE}`, explain: "경고 없이 8칸 뒤를 짚었어요. 첫 줄의 한글 네 글자가 두 칸씩 더 세어진 만큼이에요." };
}

export const TRIALS: readonly Trial[] = FILES.flatMap((file) => MIXES.flatMap((mix) => KINDS.map((kind) => ({ key: `${file.id}-${mix.id}-${kind}`, file, mix, kind, ...resultOf(file, mix.id, kind) }))));
export const mixName = ({ says, counts }: Trial["mix"]) => `${says}이라고 말하고 ${counts}${counts === "UTF-8" ? "로" : "으로"} 셈`;
export const trialName = ({ file, mix, kind, outcome }: Trial) => `${file.name}, ${mixName(mix)}, ${kind}: ${OUTCOMES[outcome]}`;

/** UTF-8 로 적을 때 차지하는 바이트 수 */
export function bytesOf(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (code < 0x80) return 1;
  if (code < 0x800) return 2;
  return code < 0x10000 ? 3 : 4;
}

export interface Ruler {
  chars: readonly { char: string; bytes: number }[];
  utf8: number;
  utf16: number;
}

export function rulerOf(line: string): Ruler {
  const chars = [...line].map((char) => ({ char, bytes: bytesOf(char) }));
  return { chars, utf8: chars.reduce((sum, { bytes }) => sum + bytes, 0), utf16: line.length };
}

export const UNITS_NOTE = "TypeScript 7.1.2에서 직접 돌린 결과예요. 단위를 착각한 버그는 제가 일부러 넣었어요. 실제로 쓰이는 매퍼에서 찾은 것이 아니에요.";
/** 스크립트가 꺼졌을 때 결과판 아래에 적는 요약 */
export const BOARD_SUMMARY = "영어만 든 파일은 네 번 모두 맞았어요. 한글 문구가 든 파일은 네 번 모두 거절됐고, 주석만 한글인 파일은 세 번 거절되고 한 번 조용히 틀렸어요.";
export const UNITS_COLUMNS = ["파일", "말한 단위", "센 단위", "짝의 종류", "결과"];
export const unitsRow = ({ file, mix, kind, outcome, output }: Trial) => [file.name, mix.says, mix.counts, kind, `${OUTCOMES[outcome]}, ${output.replace(/^messages\.toml:(\d+):(\d+) - error (TS\d+)[^]*$/, "$1행 $2열 $3")}`];
