/**
 * TinyASR 해설 글의 첫 도판 계산. 소리를 40ms 씩 넣으며 화면 글자가 바뀔 때마다 적은 기록에서,
 * 어느 순간의 글자와 그때 고친 자리를 찾는다. 기록에 없는 글자는 만들지 않는다.
 */
import { type Shot, type Take, TAKES } from "./asr-takes";

export { type Take, TAKES };

export interface Fix {
  at: number;
  /** 고치지 않은 앞 낱말 수 */
  kept: number;
  before: string;
  /** 지우기만 했으면 비어 있다 */
  after: string;
}

export interface View {
  kept: string;
  /** 방금 지운 글자. 없으면 고친 순간이 아니다 */
  erased: string;
  written: string;
  rest: string;
}

/** 고친 자국을 화면에 남겨 두는 시간(초). 바로 지우면 돌려 볼 때 눈이 따라가지 못한다 */
export const TRACE_SECONDS = 1.2;

const wordsOf = (text: string) => text.split(" ").filter(Boolean);
const bare = (text: string) => text.normalize("NFC").replace(/[^\p{L}\p{N}]/gu, "");

/** 앞 화면이 다음 화면의 앞부분이 아니면 고친 것이다. 띄어쓰기와 문장부호만 달라진 것은 치지 않는다 */
function fixBetween(before: Shot, after: Shot): Fix | null {
  if (bare(after.text).startsWith(bare(before.text))) return null;
  const [a, b] = [wordsOf(before.text), wordsOf(after.text)];
  const found = a.findIndex((word, i) => bare(word) !== bare(b[i] ?? ""));
  const kept = found < 0 ? a.length : found;
  return { at: after.at, kept, before: a.slice(kept).join(" "), after: b.slice(kept).join(" ") };
}

export const fixesOf = ({ shots }: Take): readonly Fix[] => shots.slice(1).flatMap((shot, i) => fixBetween(shots[i], shot) ?? []);

export const textAt = ({ shots }: Take, time: number) => shots.findLast(({ at }) => at <= time)?.text ?? "";
export const fixAt = (take: Take, time: number) => fixesOf(take).findLast(({ at }) => at <= time);

export function viewAt(take: Take, time: number): View {
  const text = textAt(take, time);
  const fix = fixAt(take, time);
  if (!fix || time - fix.at >= TRACE_SECONDS) return { kept: text, erased: "", written: "", rest: "" };
  const words = wordsOf(text);
  const end = fix.kept + wordsOf(fix.after).length;
  return { kept: words.slice(0, fix.kept).join(" "), erased: fix.before, written: words.slice(fix.kept, end).join(" "), rest: words.slice(end).join(" ") };
}

export const inSeconds = (time: number) => `${time.toFixed(1)}초`;
/** 다음에 고치는 순간. 끝까지 가면 처음 것으로 돌아온다 */
export const nextFix = (take: Take, time: number) => fixesOf(take).find(({ at }) => at > time) ?? fixesOf(take)[0];

export function explainFix(take: Take, time: number): string {
  const fix = fixAt(take, time);
  if (!fix) return "아직 고친 글자가 없어요.";
  if (!fix.after) return `${inSeconds(fix.at)}에 지운 글자: “${fix.before}”`;
  return `${inSeconds(fix.at)}에 고친 글자: “${fix.before}” → “${fix.after}”`;
}

/** 소리를 멈췄을 때 화면 읽기 프로그램에 알리는 말 */
export function explainHeard(take: Take, time: number): string {
  const text = textAt(take, time);
  return `${inSeconds(time)}까지 들은 글자: ${text ? `“${text}” ${explainFix(take, time)}` : "아직 없음"}`;
}

export const FIX_COLUMNS = ["들은 시간", "지운 글자", "새로 쓴 글자"];
export const fixRows = (take: Take) => fixesOf(take).map(({ at, before, after }) => [inSeconds(at), before, after || "(지우기만 함)"]);
