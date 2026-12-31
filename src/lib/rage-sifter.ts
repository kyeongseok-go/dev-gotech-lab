/**
 * 화난 부탁에서 화와 조건을 갈라 보는 예시. 글쓴이가 지어낸 문장이며 실험 결과가 아니다.
 * 2027년 3월 13일은 토요일이다.
 */

export type PieceKind = "heat" | "ask";

export interface Piece {
  kind: PieceKind;
  text: string;
  /** 조건이면 AI가 할 수 있는 일 */
  todo?: string;
}

export const PIECES: readonly Piece[] = [
  { kind: "heat", text: "아니, 이게 뭐야! 정신 안 차려?" },
  { kind: "ask", text: "날짜가 안 보이잖아. 3월 13일 토요일 낮 12시를 맨 위에 크게 써.", todo: "날짜와 시간을 맨 위에 크게 넣기" },
  { kind: "heat", text: "진짜 답답해 죽겠네." },
  { kind: "ask", text: "할머니 친구분들이 보실 거니까 글씨를 두 배로 키워.", todo: "어르신이 읽기 좋게 글씨를 두 배로 키우기" },
  { kind: "heat", text: "몇 번을 말해야 알아들어!" },
  { kind: "ask", text: "꽃 그림은 글자를 가리니까 빼고, 가족사진을 넣어.", todo: "글자를 가리는 꽃 그림을 빼고 가족사진 넣기" },
  { kind: "heat", text: "이번엔 똑바로 좀 해!" },
];

export type Sift = "all" | PieceKind;

export const SIFTS: readonly { id: Sift; name: string }[] = [
  { id: "all", name: "그대로" },
  { id: "heat", name: "화만 남기기" },
  { id: "ask", name: "조건만 남기기" },
];

export const SIFT_NOTE = "제가 지어낸 예시예요. AI에 넣어 견준 결과가 아니라, 말 속에 무엇이 들어 있는지 세어 본 것이에요.";

export function sift(id: Sift, pieces: readonly Piece[] = PIECES): Piece[] {
  return pieces.filter(({ kind }) => id === "all" || kind === id);
}

/** 남은 말에서 AI가 할 수 있는 일 */
export function todosOf(pieces: readonly Piece[]): string[] {
  return pieces.flatMap(({ todo }) => (todo ? [todo] : []));
}

/** 글자 수(빈칸 포함)와 할 일 수를 한 문장으로 */
export function explainSift(id: Sift): string {
  const left = sift(id);
  const length = left.map(({ text }) => text).join(" ").length;
  const count = todosOf(left).length;
  if (count === 0) return `${length}자를 말했는데 AI가 고칠 수 있는 것은 0가지예요. 무엇이 싫은지 들어 있지 않아요.`;
  return `${length}자 가운데 AI가 고칠 수 있는 것은 ${count}가지예요.`;
}
