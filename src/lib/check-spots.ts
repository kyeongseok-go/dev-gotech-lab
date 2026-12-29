/**
 * "AI 알고 쓰기" 여섯째 글의 도판(CheckSpotsLab) 자료와 계산.
 * 그럴듯한 글 한 장에서 확인해야 할 토막을 눌러 형광펜을 칠한다.
 * 글은 연습용으로 지어 쓴 것이다. 모델을 불러 받은 답이 아니고, 글 속의 도서관과 사람, 숫자, 문서, 주소는 모두 실제로 없다.
 * 무엇을 확인할지는 회사의 도움말에서 CHECKED 날에 직접 읽은 문장을 따랐고, 어떻게 확인할지는 이 글에서 풀어 쓴 것이다.
 */

/** 도움말을 공식 페이지에서 확인한 날 */
export const CHECKED = "2026-12-29";
const [CHECKED_YEAR, CHECKED_MONTH, CHECKED_DAY] = CHECKED.split("-").map(Number);

/** 확인할 것의 다섯 가지 */
export type SpotKind = "figure" | "person" | "quote" | "document" | "link";

export interface KindInfo {
  id: SpotKind;
  label: string;
  /** 회사 도움말이 이것을 두고 적은 말(우리말로 옮긴 것) */
  basis: string;
  /** 무엇으로 확인하는지. 이 글에서 풀어 쓴 것이다 */
  how: string;
}

export const KINDS: readonly KindInfo[] = [
  {
    id: "figure",
    label: "날짜와 숫자",
    basis: "OpenAI 도움말은 날짜와 사실이 틀리게 나올 수 있다고 하고, 데이터는 늘 확인하라고 적었어요.",
    how: "그 기관이 직접 낸 자료에서 같은 숫자를 찾아요. 숫자가 있으면 언제의 숫자인지도 봐요.",
  },
  {
    id: "person",
    label: "사람 이름과 직함",
    basis: "Gemini 도움말은 사람에 대한 답이 부정확하거나 부적절할 수 있으니 다시 확인하라고 적었어요.",
    how: "그 사람이 속한 곳의 소개 글이나 공식 기록에서 이름과 직함을 함께 봐요. 이름이 진짜여도 직함이나 한 일이 다를 수 있어요.",
  },
  {
    id: "quote",
    label: "따옴표 인용",
    basis: "OpenAI 도움말은 지어낸 인용을 예로 들었고, Claude 도움말은 그럴듯해 보이지만 사실에 바탕을 두지 않은 인용이 나올 수 있다고 적었어요.",
    how: "따옴표 안의 문장을 그대로 찾아봐요. 그 사람이 그 자리에서 한 말로 실린 원문이 있는지 봐요.",
  },
  {
    id: "document",
    label: "문서와 연구의 이름",
    basis: "OpenAI 도움말은 없는 출처를 가리키는 일을 예로 들었고, 바깥 문서를 가리키는 말은 늘 확인하라고 적었어요.",
    how: "그 이름의 문서가 실제로 있는지부터 찾아요. 있으면 적힌 쪽을 펴서 그 내용이 있는지 봐요.",
  },
  {
    id: "link",
    label: "링크",
    basis: "OpenAI 도움말은 정확해야 할 때 링크를 직접 열어 출처를 확인하라고 적었어요.",
    how: "직접 눌러서 열리는지 봐요. 열리면 답에 적힌 내용이 그 글에 있는지 봐요.",
  },
];

export function kindOf(id: string): KindInfo {
  const found = KINDS.find((one) => one.id === id);
  if (!found) throw new Error(`없는 종류입니다: ${id}`);
  return found;
}

/** tone = 자신 있게 들리게 하는 말, plain = 확인할 사실이 없는 말 */
export type PartKind = SpotKind | "tone" | "plain";

export interface Part {
  id: string;
  text: string;
  kind: PartKind;
  /** tone 과 plain 에만 있다. 눌렀을 때 알려 주는 말 */
  note?: string;
}

const TONE_NOTE = "자신 있게 들리게 하는 말이에요. 확인할 수 있는 사실은 들어 있지 않아요. 이런 말이 붙었다고 앞뒤 문장이 맞는 것은 아니에요.";

/** 연습용으로 지어 쓴 글. 새별시립도서관은 없는 곳이고, 주소의 .example 은 실제 사이트에 쓰이지 않는 이름이다 */
export const PARTS: readonly Part[] = [
  { id: "hello", text: "물어보신 새별시립도서관을 소개해 드릴게요.", kind: "plain", note: "인사말이에요. 따로 확인할 사실이 없어요." },
  { id: "opened", text: "이 도서관은 1987년 4월에 문을 열었습니다.", kind: "figure" },
  { id: "director", text: "초대 관장은 한도윤 박사였고,", kind: "person" },
  { id: "speech", text: "그는 개관식에서 \"책은 도시의 기억이다\"라고 말했습니다.", kind: "quote" },
  { id: "known", text: "잘 알려진 대로", kind: "tone", note: TONE_NOTE },
  { id: "books", text: "장서는 42만 권에 이르며,", kind: "figure" },
  { id: "paper", text: "「새별시 도서관 백서 2024」 31쪽에 따르면", kind: "document" },
  { id: "rank", text: "이용자 만족도는 도내 1위입니다.", kind: "figure" },
  { id: "address", text: "자세한 내용은 saebyeol-lib.example/history 에서 볼 수 있습니다.", kind: "link" },
  { id: "doubtless", text: "의심할 여지 없이", kind: "tone", note: TONE_NOTE },
  { id: "praise", text: "지역을 대표하는 도서관입니다.", kind: "plain", note: "평가하는 말이에요. 맞고 틀림을 가리기 어려워요. 이 평가가 기댄 앞의 숫자를 확인하면 돼요." },
];

export const isSpot = ({ kind }: Part): boolean => kind !== "tone" && kind !== "plain";
export const SPOTS: readonly Part[] = PARTS.filter(isSpot);
export const TONES: readonly Part[] = PARTS.filter(({ kind }) => kind === "tone");

export function partOf(id: string): Part {
  const found = PARTS.find((one) => one.id === id);
  if (!found) throw new Error(`글에 없는 토막입니다: ${id}`);
  return found;
}

/** 표시가 남는 토막: 확인할 곳에는 형광펜이, 자신 있는 말투에는 물결 밑줄이 남는다 */
export const leavesMark = ({ kind }: Part): boolean => kind !== "plain";

/** 누른 토막의 표시를 켜거나 끈다. 표시가 남지 않는 토막은 그대로 둔다. 받은 배열은 바꾸지 않는다 */
export function toggle(marked: readonly string[], id: string): string[] {
  if (!leavesMark(partOf(id))) return [...marked];
  return marked.includes(id) ? marked.filter((one) => one !== id) : [...marked, id];
}

/** 확인할 곳을 모두 칠한 상태. 이미 찾은 말투 표시는 남긴다 */
export function revealAll(marked: readonly string[]): string[] {
  const rest = SPOTS.map(({ id }) => id).filter((id) => !marked.includes(id));
  return [...marked, ...rest];
}

export const foundSpots = (marked: readonly string[]): Part[] => SPOTS.filter(({ id }) => marked.includes(id));
export const isDone = (marked: readonly string[]): boolean => foundSpots(marked).length === SPOTS.length;

export function headline(marked: readonly string[]): string {
  const found = foundSpots(marked).length;
  if (found === SPOTS.length) return `확인할 곳 ${SPOTS.length}곳을 모두 칠했어요`;
  return `확인할 곳 ${SPOTS.length}곳 가운데 ${found}곳을 칠했어요`;
}

export const FIRST_LINE = `확인해야 한다고 생각하는 토막을 눌러 보세요. 확인할 곳은 ${SPOTS.length}곳이고, 자신 있게 들리게 하는 말이 ${TONES.length}곳 섞여 있어요.`;
export const DONE_LINE = "칠한 곳은 틀린 곳이 아니라 맞는지 봐야 하는 곳이에요. 물결 밑줄이 그어지는 말투에는 확인할 사실이 없었어요.";

/** 끝 글자에 받침이 있는지에 따라 붙는 말을 고른다 */
const hasFinal = (word: string): boolean => (word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0;
const isIt = (word: string): string => `${word}${hasFinal(word) ? "이에요" : "예요"}`;
const since = (word: string): string => `${word}${hasFinal(word) ? "이라" : "라"}`;

/** 방금 누른 토막을 말로 풀어 준다. 틀렸다고 하지 않고, 무엇으로 확인하는지까지만 말한다 */
export function explain(id: string, marked: readonly string[]): string {
  const part = partOf(id);
  if (!isSpot(part)) return part.note ?? "";
  const { label, how } = kindOf(part.kind);
  if (!marked.includes(id)) return `"${part.text}"의 표시를 지웠어요. 이곳은 ${since(label)} 확인할 곳이에요.`;
  return `${isIt(label)}. ${how}`;
}

/** 도판 아래에 읽어 주는 한 줄. 다 칠했으면 맺는 말을 붙인다 */
export function statusLine(marked: readonly string[], last: string | null): string {
  const line = last ? explain(last, marked) : "";
  if (isDone(marked)) return line ? `${line} ${DONE_LINE}` : DONE_LINE;
  return line || FIRST_LINE;
}

export const LAB_NOTE = `그림 속 글은 연습용으로 제가 지어 쓴 것이에요. AI에게 받은 답이 아니에요. 새별시립도서관과 글 속의 사람, 숫자, 문서, 주소는 모두 실제로 없어요. 무엇을 확인할지는 OpenAI, Anthropic, Google의 도움말(${CHECKED_YEAR}년 ${CHECKED_MONTH}월 ${CHECKED_DAY}일 확인)에 적힌 것을 따랐고, 어떻게 확인할지는 제가 풀어 쓴 것이에요. 칠한 곳은 틀린 곳이 아니라 맞는지 봐야 하는 곳이에요.`;

export const KIND_COLUMNS: readonly string[] = ["확인할 것", "도움말에 적힌 말", "확인하는 법"];

/** 본문과 리더에 싣는 표: 확인할 것 다섯 가지 */
export function kindRows(): string[][] {
  return KINDS.map(({ label, basis, how }) => [label, basis, how]);
}

export const SPOT_COLUMNS: readonly string[] = ["글의 토막", "무엇인가", "확인하는 법"];

/** 도판을 누르지 못하는 곳(RSS 리더, 스크립트가 꺼진 화면)에 싣는 표: 확인할 곳 전부 */
export function spotRows(): string[][] {
  return SPOTS.map(({ text, kind }) => {
    const { label, how } = kindOf(kind);
    return [text, label, how];
  });
}

/** 누르지 못하는 곳에 싣는 말투 줄 */
export function toneLines(): string[] {
  return TONES.map(({ text, note }) => `"${text}": ${note}`);
}

/** 지어낸 글 전체를 한 줄로 */
export const SHEET_TEXT = PARTS.map(({ text }) => text).join(" ");
