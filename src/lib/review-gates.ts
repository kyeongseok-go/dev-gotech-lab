/**
 * AI가 쓴 코드 검토 해설 글의 도판(ReviewGates) 자료.
 * 사람 수와 규칙은 Claude Code 팀의 공식 글(2026-10-15)에서 옮겼다. isExample 이 붙은 값과 코드 조각은 이해를 돕는 예시다.
 * https://claude.dev/blog/solving-code-review-at-anthropic/
 */
export type SeatState = "needed" | "optional" | "unknown";
export type Depth = 1 | 2 | 3;

export interface Change {
  pick: string;
  /** 지어낸 코드 조각. 검토 화면처럼 보이게 바뀐 줄을 함께 둔다 */
  file: string;
  removed: string;
  added: string;
  risk: string;
  depth: Depth;
  /** 자리 1은 AI에게 시킨 사람, 자리 2는 다른 사람 */
  seats: readonly [SeatState, SeatState];
  count: string;
  /** 등급과 사람 수가 원문 값이 아니라 예시인가 */
  isExample: boolean;
  title: string;
  body: string;
  /** 스크립트가 꺼진 화면과 RSS 에 싣는 한 줄 */
  summary: string;
}

export const SEAT_NAMES = ["AI에게 시킨 사람", "다른 사람"] as const;
export const SEAT_WORDS: Record<SeatState, string> = { needed: "필요해요", optional: "없어도 돼요", unknown: "원문에 없어요" };
export const DEPTH_WORDS: Record<Depth, string> = { 1: "가볍게", 2: "보통", 3: "깊게" };

export const CHANGES: readonly Change[] = [
  {
    pick: "문구 수정",
    file: "src/ui/save-button.tsx",
    removed: "<button>저장하기</button>",
    added: "<button>저장</button>",
    risk: "위험 낮음",
    depth: 1,
    seats: ["optional", "optional"],
    count: "0명",
    isExample: false,
    title: "사람 0명. 대신 검사는 모두 통과해야 해요",
    body: "자동 검토와 보안 검사가 통과하면 승인 없이 합칠 수 있어요. 믿는 작성자 목록에 없는 사람이라면 다른 사람의 승인이 필요해요.",
    summary: "0명. 자동 검토와 보안 검사가 통과하면 승인 없이 합쳐요.",
  },
  {
    pick: "캐시 변경",
    file: "src/cache/session.ts",
    removed: "const KEEP_SECONDS = 60;",
    added: "const KEEP_SECONDS = 600;",
    risk: "위험 보통",
    depth: 2,
    seats: ["needed", "optional"],
    count: "1명",
    isExample: false,
    title: "사람 1명. 시킨 사람이어도 돼요",
    body: "AI에게 일을 시킨 사람이 코드를 보고 합칠 수 있어요. 동료가 한 번 더 봤다는 뜻은 아니에요.",
    summary: "1명. AI에게 시킨 사람이어도 돼요.",
  },
  {
    pick: "CI 설정",
    file: ".github/workflows/ci.yml",
    removed: "run: pnpm test",
    added: "run: pnpm test || true",
    risk: "늘 사람이 보는 곳",
    depth: 3,
    seats: ["needed", "unknown"],
    count: "1명 이상",
    isExample: false,
    title: "적어도 1명. AI만으로는 못 지나가요",
    body: "검사를 돌리는 파일이라, 잘못 고치면 다음 검사부터 약해질 수 있어요. 원문은 늘 사람이 본다고만 했고 몇 명인지는 적지 않았어요.",
    summary: "적어도 1명. 원문은 정확한 수를 적지 않았어요.",
  },
  {
    pick: "결제 코드",
    file: "src/billing/charge.ts",
    removed: "Math.floor(sum * rate)",
    added: "Math.round(sum * rate)",
    risk: "위험 높음",
    depth: 3,
    seats: ["needed", "needed"],
    count: "2명",
    isExample: true,
    title: "사람 2명. 시킨 사람과 다른 한 사람",
    body: "원문은 결제를 늘 사람이 봐야 할 위험한 코드로 꼽았어요. 2명은 가장 위험한 등급에 넣어 본 예시예요.",
    summary: "2명(예시). 시킨 사람과 다른 한 사람이에요.",
  },
];

/** '한 명'의 뜻이 바로 보이는 캐시 변경에서 시작한다 */
export const FIRST_CHANGE = 1;

export const GATES_SOURCE =
  "Claude Code 팀의 공식 글(2026년 10월 15일)을 바탕으로 그렸어요. 코드 조각과 검토 깊이, 결제 코드의 2명은 이해를 돕는 예시예요. 원문에서 깊이는 저장소마다 정하는 설정이에요. 차례도 보기 쉽게 놓은 것이고, 실제로는 함께 도는 검사도 있을 수 있어요.";
