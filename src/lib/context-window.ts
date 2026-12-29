/**
 * "AI 알고 쓰기" 셋째 글의 도판(ContextWindowLab) 계산.
 * 대화와 토큰 수는 scripts/context-window/count.py 가 tiktoken 으로 세어 만든 것을 그대로 쓴다.
 * 차례 번호와 고른 설정에서 창의 모습을 계산해 낼 뿐, 상태를 따로 들고 있지 않는다.
 */
import { MEASURED } from "./context-window-data";

export type Who = "me" | "ai" | "note";
/** 창이 넘칠 때 하는 일. push = 가장 오래된 블록부터 내보낸다, note = 가장 오래된 질문과 답을 쪽지로 줄여 적는다 */
export type Mode = "push" | "note";
export type Size = "small" | "large";

export interface Block {
  id: string;
  who: Who;
  text: string;
  tokens: number;
}

/** 어느 차례까지 보낸 뒤의 창 */
export interface View {
  /** 지금까지 보낸 말의 수. 0 은 아직 아무 말도 하지 않은 새 대화 */
  turn: number;
  limit: number;
  /** 창 안의 블록. 오래된 것부터 */
  blocks: readonly Block[];
  /** 창 밖으로 나갔거나 쪽지로 접힌 블록. 오래된 것부터 */
  gone: readonly Block[];
  /** 쪽지로 접힌 질문과 답의 쌍 수 */
  folded: number;
  /** 이번 차례에 AI가 읽은 토큰 수 */
  read: number;
  /** 첫 차례부터 읽은 양을 모두 더한 것 */
  readTotal: number;
  /** 이번 차례에, AI가 읽기 전에 창에서 빠진 블록 */
  leftBefore: readonly Block[];
  /** 이번 차례에, 답이 붙은 뒤 창에서 빠진 블록 */
  leftAfter: readonly Block[];
  /** AI가 읽을 때 이름이 어디에 있었나 */
  nameIn: "blocks" | "note" | null;
}

export const LIMITS: Readonly<Record<Size, number>> = { small: 150, large: 300 };
export const MODES: readonly { value: Mode; name: string }[] = [{ value: "push", name: "밀어내기" }, { value: "note", name: "줄여 적기" }];
export const SIZES: readonly { value: Size; name: string }[] = [
  { value: "small", name: `작은 창 (${LIMITS.small})` },
  { value: "large", name: `큰 창 (${LIMITS.large})` },
];
/** 첫 말에서 알려 주고 마지막 말에서 되묻는 이름 */
export const NAME = "보리";
export const WHO_NAMES: Readonly<Record<Who, string>> = { me: "나", ai: "AI", note: "쪽지" };

const { turns: TURNS, answerSeen: SEEN, answerUnseen: UNSEEN, notes: NOTES } = MEASURED;
export const LAST_TURN = TURNS.length;
export const MY_LINES: readonly string[] = TURNS.map(({ me }) => me.text);

const [YEAR, MONTH, DAY] = MEASURED.date.split("-").map(Number);
export const LAB_NOTE = `블록의 높이는 OpenAI가 만든 도구 ${MEASURED.tool}의 ${MEASURED.encoding} 인코딩으로 ${YEAR}년 ${MONTH}월 ${DAY}일에 센 토큰 수를 따라요. 창 크기 ${LIMITS.small}과 ${LIMITS.large}은 화면에 담으려고 아주 작게 잡은 것이에요. 대화와 AI의 답, 줄여 적은 쪽지는 설명하려고 지은 글이고 모델에게 받은 것이 아니에요. 실제 창에는 앱이 붙이는 지시문 같은 것도 들어가는데 여기서는 뺐어요. 창이 찼을 때 실제 앱이 하는 일은 앱마다 달라요.`;

export const sum = (blocks: readonly Block[]): number => blocks.reduce((total, { tokens }) => total + tokens, 0);
const mentionsName = ({ text }: Block): boolean => text.includes(NAME);
const noteAt = (folded: number): Block | undefined => (NOTES[folded - 1] ? { id: `note-${folded}`, who: "note", ...NOTES[folded - 1] } : undefined);

type Desk = Pick<View, "blocks" | "gone" | "folded">;

/** 밀어내기: 창에 들 때까지 가장 오래된 블록을 하나씩 내보낸다 */
function pushOut({ blocks, gone, folded }: Desk, limit: number): Desk {
  const over = blocks.findIndex((_, i) => sum(blocks.slice(i)) <= limit);
  const cut = over < 0 ? blocks.length - 1 : over;
  return { blocks: blocks.slice(cut), gone: [...gone, ...blocks.slice(0, cut)], folded };
}

/** 줄여 적기: 창에 들 때까지 가장 오래된 질문과 답을 한 쌍씩 쪽지로 접는다. 쪽지는 접을 때마다 새로 적는다 */
function foldOldest(desk: Desk, limit: number): Desk {
  if (sum(desk.blocks) <= limit) return desk;
  const note = noteAt(desk.folded + 1);
  if (!note) throw new Error(`더 줄여 적을 쪽지가 없습니다: ${desk.folded}쌍을 접은 뒤에도 ${sum(desk.blocks)}토큰`);
  const spoken = desk.blocks.filter(({ who }) => who !== "note");
  return foldOldest({ blocks: [note, ...spoken.slice(2)], gone: [...desk.gone, ...spoken.slice(0, 2)], folded: desk.folded + 1 }, limit);
}

const FIT: Readonly<Record<Mode, (desk: Desk, limit: number) => Desk>> = { push: pushOut, note: foldOldest };

function whereIsName(blocks: readonly Block[]): View["nameIn"] {
  if (blocks.some((block) => block.who !== "note" && mentionsName(block))) return "blocks";
  return blocks.some(mentionsName) ? "note" : null;
}

/** 마지막 차례의 답은 창에 이름이 보이는지에 따라 갈린다 */
function answerAt(index: number, nameIn: View["nameIn"]): Block {
  const turn = TURNS[index];
  return { id: `ai-${index + 1}`, who: "ai", ...("ai" in turn ? turn.ai : nameIn ? SEEN : UNSEEN) };
}

/** 말 하나를 보내고 답을 받는다: 내 말을 넣고, 창에 든 것을 모두 읽고, 답을 붙인다. 넘칠 때마다 자리를 낸다 */
function next(view: View, mode: Mode): View {
  const fit = (desk: Desk) => FIT[mode](desk, view.limit);
  const mine: Block = { id: `me-${view.turn + 1}`, who: "me", ...TURNS[view.turn].me };
  const asked = fit({ ...view, blocks: [...view.blocks, mine] });
  const read = sum(asked.blocks);
  const nameIn = whereIsName(asked.blocks);
  const answered = fit({ ...asked, blocks: [...asked.blocks, answerAt(view.turn, nameIn)] });
  return {
    ...answered,
    turn: view.turn + 1,
    limit: view.limit,
    read,
    readTotal: view.readTotal + read,
    leftBefore: asked.gone.slice(view.gone.length),
    leftAfter: answered.gone.slice(asked.gone.length),
    nameIn,
  };
}

/** 말을 turn 번 보낸 뒤의 창 */
export function viewAt(turn: number, size: Size, mode: Mode): View {
  if (!Number.isInteger(turn) || turn < 0 || turn > LAST_TURN) throw new Error(`없는 차례입니다: ${turn}`);
  const empty: View = { turn: 0, limit: LIMITS[size], blocks: [], gone: [], folded: 0, read: 0, readTotal: 0, leftBefore: [], leftAfter: [], nameIn: null };
  return TURNS.slice(0, turn).reduce((view) => next(view, mode), empty);
}

/** 이번 차례에 새로 들어온 블록인가(내 말, 답, 새로 적은 쪽지) */
export function isFresh({ turn, leftBefore, leftAfter }: View, { id, who }: Block): boolean {
  if (who === "note") return leftBefore.length + leftAfter.length > 0;
  return id === `me-${turn}` || id === `ai-${turn}`;
}

const ORDINALS = ["", "첫", "두", "세", "네", "다섯", "여섯"];
const leftLine = (left: readonly Block[], mode: Mode): string =>
  mode === "push" ? `가장 오래된 블록 ${left.length}개가 창 밖으로 나갔어요.` : `가장 오래된 질문과 답 ${left.length / 2}쌍을 쪽지로 줄여 적었어요.`;

function nameLine({ nameIn, gone }: View): string {
  if (nameIn === "blocks") return `"${NAME}"가 든 블록이 창에 남아 있어서 AI는 이름을 답해요.`;
  if (nameIn === "note") return `"${NAME}"가 든 블록은 접혔지만 이름이 쪽지에 남아 있어서 AI는 이름을 답해요.`;
  return `"${NAME}"가 든 블록 ${gone.filter(mentionsName).length}개가 모두 창 밖에 있어서 AI는 이름을 보지 못해요.`;
}

/** 방금 누른 차례에 일어난 일을 말로 풀어 준다. 계산한 숫자만 말한다 */
export function explain(view: View, mode: Mode): string {
  const { turn, limit, read, leftBefore, leftAfter } = view;
  if (turn === 0) return "창이 비어 있어요. 새 대화는 이렇게 아무것도 없는 데서 시작해요. \"한마디 더\"를 누르면 첫 말이 들어가요.";
  const sent = `${ORDINALS[turn]} 번째 말을 보냈어요.`;
  const reading = leftBefore.length > 0
    ? `창이 ${limit}토큰을 넘어서 ${leftLine(leftBefore, mode)} AI는 창에 남은 ${read}토큰을 처음부터 읽고 답했어요.`
    : `AI는 창에 든 ${read}토큰을 ${turn === 1 ? "읽고" : "처음부터 다시 읽고"} 답했어요.`;
  const after = leftAfter.length > 0 ? `답이 붙자 창이 ${limit}토큰을 넘어서 ${leftLine(leftAfter, mode)}` : "";
  return [sent, reading, turn === LAST_TURN ? nameLine(view) : "", after].filter(Boolean).join(" ");
}

export const gaugeLine = ({ limit, blocks }: View): string => `${limit}토큰 가운데 ${sum(blocks)}토큰`;

const SETTINGS: readonly { size: Size; mode: Mode; name: string }[] = [
  { size: "large", mode: "push", name: `큰 창(${LIMITS.large})` },
  { size: "small", mode: "push", name: `작은 창(${LIMITS.small}), 밀어내기` },
  { size: "small", mode: "note", name: `작은 창(${LIMITS.small}), 줄여 적기` },
];
export const TABLE_COLUMNS: readonly string[] = ["차례", "내가 보낸 말", ...SETTINGS.map(({ name }) => `${name}에서 읽은 양`)];

/** 도판을 그리지 못하는 곳(RSS 리더, 스크립트가 꺼진 화면)에 싣는 표: 차례마다 설정별로 읽은 토큰 수 */
export function tableRows(): string[][] {
  return MY_LINES.map((line, i) => [String(i + 1), line, ...SETTINGS.map(({ size, mode }) => `${viewAt(i + 1, size, mode).read}토큰`)]);
}

/** 설정마다 마지막 물음에 어떤 답이 나오고, 읽은 양이 모두 얼마였는지 */
export function outcomeLines(): string[] {
  return SETTINGS.map(({ size, mode, name }) => {
    const last = viewAt(LAST_TURN, size, mode);
    const answer = last.blocks.find(({ id }) => id === `ai-${LAST_TURN}`)!.text;
    return `${name}: 여섯 번 동안 읽은 양은 모두 ${last.readTotal}토큰이고, 마지막 물음에 "${answer}"라고 답해요.`;
  });
}
