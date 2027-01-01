/**
 * Blood 0.0.30에서 직접 돌린 기록(2027-01-01, 리눅스 컨테이너).
 * 시험 세 개가 모두 통과한 상태에서 한 곳만 고치고 `blood test`를 다시 돌렸다. 경우마다 새 프로젝트에서 시작했다.
 */

export type Outcome = "cached" | "ran" | "failed";

export const OUTCOME_NAMES: Record<Outcome, string> = {
  cached: "안 돌림 (지난 결과 사용)",
  ran: "다시 돌림 (통과)",
  failed: "다시 돌림 (틀린 곳 찾음)",
};

export const SHOP_TESTS = ["두 잔 값을 더한다", "세 잔 값을 더한다", "이름을 불러 준다"] as const;

export interface Edit {
  id: "none" | "comment" | "greeting" | "wrong" | "rename";
  name: string;
  /** 바뀐 줄. 고치지 않았으면 처음 코드 */
  code: string;
  /** SHOP_TESTS 와 같은 차례 */
  outcomes: readonly [Outcome, Outcome, Outcome];
  told: string;
}

export const EDITS: readonly Edit[] = [
  { id: "greeting", name: "인사말 바꾸기", code: "어서 오세요 → 반가워요", outcomes: ["cached", "cached", "ran"], told: "인사말을 쓰는 시험 하나만 다시 돌았어요." },
  { id: "wrong", name: "계산을 틀리게 바꾸기", code: "price * count → price + count", outcomes: ["failed", "failed", "cached"], told: "곱하기를 더하기로 바꿨더니, 계산을 쓰는 두 시험이 다시 돌아서 둘 다 잡아냈어요." },
  { id: "comment", name: "설명만 달기", code: "/// 커피값을 구해요", outcomes: ["cached", "cached", "cached"], told: "사람이 읽는 설명은 결과를 바꾸지 않으니 하나도 돌지 않았어요." },
  { id: "rename", name: "계산 코드의 이름 바꾸기", code: "total → sum_price", outcomes: ["ran", "ran", "cached"], told: "계산은 그대로인데도 두 시험이 다시 돌았어요. Blood는 코드에 붙인 이름만 달라져도 바뀌었다고 봐요." },
  { id: "none", name: "그대로 두기", code: "price * count", outcomes: ["cached", "cached", "cached"], told: "바뀐 것이 없으니 하나도 돌지 않았어요." },
];

export const SHOP_NOTE = "커피값을 구하는 작은 프로그램을 Blood 0.0.30으로 만들고, 한 곳씩 고쳐 가며 직접 돌린 기록이에요. 이 화면에서 Blood가 도는 것은 아니에요.";

/** "두 잔 값을 더한다: 안 돌림 (지난 결과 사용)" */
export function outcomeRows({ outcomes }: Edit): string[] {
  return SHOP_TESTS.map((test, index) => `${test}: ${OUTCOME_NAMES[outcomes[index]]}`);
}

export function rerunCount({ outcomes }: Edit): number {
  return outcomes.filter((outcome) => outcome !== "cached").length;
}
