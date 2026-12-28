/**
 * "AI 알고 쓰기" 넷째 글의 도판(AskWellLab) 계산.
 * 한 줄짜리 요청에 다섯 칸의 문장을 켜고 끄면 요청문이 어떻게 달라지는지만 보여 준다. AI의 답은 다루지 않는다.
 * 요청문과 토큰 수는 scripts/ask-well/count.py 가 tiktoken 으로 세어 만든 것을 그대로 쓴다.
 */
import { MEASURED } from "./ask-well-data";

export type SlotId = (typeof MEASURED.slots)[number]["id"];

export interface Slot {
  id: SlotId;
  /** 화면에 보이는 칸 이름 */
  name: string;
  /** 켜면 요청문에 붙는 문장 */
  text: string;
  /** 꺼져 있을 때 요청문에 적혀 있지 않은 것 */
  missing: string;
}

/** 처음 쓴 한 줄. 늘 요청문의 맨 앞에 있다 */
export const BASE: string = MEASURED.base;
export const BASE_NAME = "처음 한 줄";
export const SLOTS: readonly Slot[] = MEASURED.slots;
/** 문장 사이에 넣는 것. scripts/ask-well/count.py 의 JOINER 와 같아야 한다 */
export const JOINER = " ";
export const NONE: readonly SlotId[] = [];
export const ALL: readonly SlotId[] = SLOTS.map(({ id }) => id);

/** 칸 하나를 켜져 있으면 끄고, 꺼져 있으면 켠다. 받은 목록은 바꾸지 않는다 */
export const toggle = (on: readonly SlotId[], id: SlotId): readonly SlotId[] => (on.includes(id) ? on.filter((one) => one !== id) : [...on, id]);

/** 켠 칸. 누른 순서와 상관없이 늘 정해진 칸 순서로 돌려준다 */
export const filledOf = (on: readonly SlotId[]): readonly Slot[] => SLOTS.filter(({ id }) => on.includes(id));
export const missingOf = (on: readonly SlotId[]): readonly Slot[] => SLOTS.filter(({ id }) => !on.includes(id));

/** 지금 켠 칸으로 만든 요청문. 복사 단추가 건네는 글과 같다 */
export const requestText = (on: readonly SlotId[]): string => [BASE, ...filledOf(on).map(({ text }) => text)].join(JOINER);

export interface Counts {
  filled: number;
  /** 빈칸과 문장 부호를 포함한 글자 수 */
  chars: number;
  tokens: number;
}

export function countsOf(on: readonly SlotId[]): Counts {
  const key = SLOTS.map(({ id }) => (on.includes(id) ? "1" : "0")).join("") as keyof typeof MEASURED.tokens;
  return { filled: filledOf(on).length, chars: [...requestText(on)].length, tokens: MEASURED.tokens[key] };
}

export const lengthLine = ({ chars, tokens }: Counts): string => `${chars}자, ${tokens}토큰`;

/** 지금 요청문에 무엇이 적혀 있고 무엇이 없는지 말로 풀어 준다. 답이 어떻게 달라지는지는 말하지 않는다 */
export function explain(on: readonly SlotId[]): string {
  const counts = countsOf(on);
  const filled = filledOf(on);
  const missing = missingOf(on);
  if (filled.length === 0) return `처음 쓴 한 줄만 있어요. ${lengthLine(counts)}이에요. 선물을 추천해 달라는 말은 있지만 ${SLOTS.length}칸이 모두 비어 있어요. 칸을 하나씩 켜 보세요.`;
  const length = `요청문은 ${lengthLine(counts)}이에요.`;
  if (missing.length === 0) return `${SLOTS.length}칸을 모두 채웠어요. ${length} 이 그림은 요청문까지만 보여 줘요. 답이 달라지는지는 쓰는 앱에 붙여 넣어 견줘 보세요.`;
  return `${filled.map(({ name }) => name).join(", ")} 칸을 채웠어요. ${length} 아직 적지 않은 것은 ${missing.length}가지예요: ${missing.map((slot) => slot.missing).join(", ")}.`;
}

export const COPY_DONE = "요청문을 복사했어요. 쓰는 AI 앱의 입력 칸에 붙여 넣어 보세요.";
export const COPY_FAILED = "복사하지 못했어요. 위의 요청문을 직접 골라 복사해 주세요.";

const [YEAR, MONTH, DAY] = MEASURED.date.split("-").map(Number);
export const LAB_NOTE = `요청문은 설명하려고 지은 글이에요. 모델에 보내 본 것이 아니고, AI의 답은 이 그림에 없어요. 네 칸과 본보기(${SLOTS.map(({ name }) => name).join(", ")})는 이 연재가 쓰는 틀이고 회사가 정한 공식이 아니에요. 토큰 수는 OpenAI가 만든 도구 ${MEASURED.tool}의 ${MEASURED.encoding} 인코딩으로 ${YEAR}년 ${MONTH}월 ${DAY}일에 센 것이고, 다른 모델에서는 다를 수 있어요.`;

export const TABLE_COLUMNS: readonly string[] = ["칸", "켜면 붙는 문장", "비워 두면 요청문에 없는 것", "여기까지 켠 요청문의 길이"];

/** 도판을 그리지 못하는 곳(RSS 리더, 스크립트가 꺼진 화면)에 싣는 표: 칸을 위에서부터 하나씩 켰을 때 */
export function tableRows(): string[][] {
  return [
    [BASE_NAME, BASE, "", lengthLine(countsOf(NONE))],
    ...SLOTS.map(({ name, text, missing }, i) => [name, text, missing, lengthLine(countsOf(ALL.slice(0, i + 1)))]),
  ];
}
