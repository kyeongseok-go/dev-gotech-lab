/**
 * 에이전트 수 해설 글의 도판(AgentSplit) 계산. 이해를 돕는 모형이고 잰 값이 아니다.
 *   시간(분) = 나눌 수 없는 부분 + 나눌 수 있는 부분 ÷ n + 맞추고 합치기 × (n − 1)
 *   토큰(배) = 1 + 하나 늘 때마다 더 드는 몫 × (n − 1)
 */
export interface Work {
  name: string;
  example: string;
  headline: string;
  /** 나눌 수 없는 부분(분) */
  serial: number;
  /** 나눌 수 있는 부분(분) */
  shared: number;
  /** 하나 늘 때마다 붙는 맞추고 합치는 시간(분) */
  merge: number;
  /** 하나 늘 때마다 더 드는 토큰(배) */
  extraTokens: number;
}

export const WORKS: readonly Work[] = [
  { name: "넓게 찾기", example: "회사 여러 곳을 따로 조사하기", headline: "처음에는 많이 줄고, 갈수록 덜 줄어요", serial: 6, shared: 54, merge: 1, extraTokens: 0.5 },
  { name: "반쯤 나뉘는 일", example: "함께 뼈대를 정하고 화면을 나눠 만들기", headline: "조금 빨라지다가 멈춰요", serial: 30, shared: 30, merge: 2, extraTokens: 0.7 },
  { name: "차례로 이어지는 일", example: "원인을 찾고, 고치고, 다시 확인하기", headline: "나눠도 빨라지지 않고, 토큰만 늘어요", serial: 54, shared: 6, merge: 3, extraTokens: 0.9 },
];

export const MAX_AGENTS = 8;
export const FIRST_AGENTS = 4;
/** 하나가 하면 어떤 일이든 60분이다 */
export const SOLO_MINUTES = 60;
/** 종류를 바꿔도 견줄 수 있게 축을 고정한다 */
export const TIME_AXIS = 80;
export const TOKEN_AXIS = 8;
export const AGENT_COUNTS = Array.from({ length: MAX_AGENTS }, (_, i) => i + 1);
/** 스크립트가 꺼진 화면과 RSS 에 싣는 개수 */
export const BRIEF_COUNTS = [1, 4, 8] as const;

export const MODEL_NOTICE = { strong: "잰 결과가 아니라 이해를 돕는 모형이에요.", rest: "숫자는 제가 정한 가정으로 계산했어요." } as const;
export const MODEL_LIMIT = "할 일의 양은 그대로라고 봤어요. 실제로는 여럿이 더 많이 뒤져서 오래 걸리기도 해요. 답이 얼마나 정확한지는 이 그림에 없어요.";
export const MODEL_FORMULA = "시간은 나눌 수 없는 부분 + 나눌 수 있는 부분 ÷ 에이전트 수 + 합치는 시간 × (에이전트 수 − 1)로 계산했어요.";

export interface Split {
  /** 한 에이전트가 맡은 조각(분) */
  share: number;
  /** 맞추고 합치는 시간(분) */
  merging: number;
  /** 반올림하지 않은 전체 시간. 막대는 이 값으로 그린다 */
  total: number;
  /** 화면에 적는 시간. 마지막에 한 번만 반올림한다 */
  minutes: number;
  tokens: number;
  tokenText: string;
}

export function split({ serial, shared, merge, extraTokens }: Work, agents: number): Split {
  const share = shared / agents;
  const merging = merge * (agents - 1);
  const total = serial + share + merging;
  const tokens = 1 + extraTokens * (agents - 1);
  return { share, merging, total, minutes: Math.round(total), tokens, tokenText: `${tokens.toFixed(1)}배` };
}

export const headlineOf = (work: Work, agents: number) => (agents === 1 ? "아직 나누지 않았어요" : work.headline);

function againstSolo(minutes: number): string {
  const saved = SOLO_MINUTES - minutes;
  if (saved === 0) return "하나와 같아요.";
  return saved > 0 ? `하나보다 ${saved}분 빨라요.` : `하나보다 ${-saved}분 느려요.`;
}

/** 앞 개수와의 차이는 화면에 보이는 값끼리 뺀다. 그래야 독자가 빼 봐도 맞는다 */
function againstPrevious(work: Work, agents: number): string {
  const before = agents - 1;
  const change = split(work, agents).minutes - split(work, before).minutes;
  if (change === 0) return ` ${before}개일 때와 거의 같아요.`;
  return ` ${before}개일 때보다 ${Math.abs(change)}분 ${change < 0 ? "줄었어요" : "늘었어요"}.`;
}

export function detailOf(work: Work, agents: number): string {
  if (agents === 1) return `하나가 하면 ${SOLO_MINUTES}분이에요. 이 값을 기준으로 견줘요.`;
  const { minutes, tokenText } = split(work, agents);
  return `${agents}개면 약 ${minutes}분이에요. ${againstSolo(minutes)}${agents > 2 ? againstPrevious(work, agents) : ""} 토큰은 ${tokenText}예요.`;
}
