/**
 * 스킬 효과 실험 세 개의 숫자와, 스킬이 열리기까지의 네 단계.
 * 값은 2026년 12월 25일에 원문을 열어 확인했다. 실험마다 과제와 채점이 달라 서로 견주지 않는다.
 */

/** none = 스킬 없음, skill = 스킬 있음, other = 스킬이 아닌 방법이나 개수 */
export type BarKind = "none" | "skill" | "other";

export interface TrialBar {
  label: string;
  value: number;
  /** 화면에 적는 값. 원문의 자릿수와 "이상" 같은 단서를 살린다 */
  text: string;
  kind: BarKind;
}

export interface TrialView {
  id: string;
  label: string;
  /** 축의 끝. 축은 늘 0에서 시작한다 */
  max: number;
  /** 축 끝에 붙이는 단위. 없으면 % */
  unit?: string;
  bars: readonly TrialBar[];
  title: string;
  body: string;
}

export interface Trial {
  id: string;
  name: string;
  setup: string;
  source: { label: string; href: string };
  views: readonly TrialView[];
}

const percent = (label: string, value: number, kind: BarKind, text = `${value}%`): TrialBar => ({ label, value, text, kind });
const count = (label: string, value: number): TrialBar => ({ label, value, text: `${value}개`, kind: "other" });

const VERCEL: Trial = {
  id: "vercel",
  name: "Vercel",
  setup: "Vercel이 2026년 1월 27일에 공개한 자체 실험. Next.js 16의 새 기능으로 코드를 쓰게 했어요. 과제 수와 모델 이름은 적혀 있지 않아요.",
  source: { label: "Vercel 글", href: "https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals" },
  views: [
    {
      id: "pass", label: "통과율", max: 100,
      bars: [
        percent("문서 없음", 53, "none"),
        percent("스킬만 줌", 53, "skill"),
        percent("AGENTS.md에 스킬을 쓰라고 적음", 79, "skill"),
        percent("AGENTS.md에 문서 목차를 넣음", 100, "other"),
      ],
      title: "스킬만 주면 그대로, 쓰라고 하면 79%",
      body: "문서로 가는 목차를 늘 보이는 AGENTS.md에 넣었을 때는 모두 통과했어요.",
    },
    {
      id: "open", label: "스킬을 연 비율", max: 100,
      bars: [percent("스킬만 줌", 44, "skill"), percent("AGENTS.md에 스킬을 쓰라고 적음", 95, "skill", "95% 이상")],
      title: "스킬만 주면 절반도 열지 않았어요",
      body: "원문은 \"56%에서 한 번도 열리지 않았다\"고 적었어요. 44%는 100에서 56을 뺀 값이에요.",
    },
  ],
};

const BENCH: Trial = {
  id: "bench",
  name: "SWE-Skills-Bench",
  setup: "난징대 등의 연구자들이 2026년 10월 27일에 고친 논문 2판. 공개 스킬 98개를 요구 사항 10개씩, 에이전트 구성 4가지로 견줬어요(3,920쌍). 스킬은 처음부터 열어 줬어요.",
  source: { label: "논문 2판", href: "https://arxiv.org/abs/2603.15401v2" },
  views: [
    {
      id: "average", label: "전체 평균", max: 100,
      bars: [percent("스킬 없음", 76.59, "none"), percent("스킬 있음", 76.93, "skill")],
      title: "평균 차이는 0.34%포인트",
      body: "검사 항목을 통과한 비율의 평균이에요. 스킬을 빠짐없이 열어 줬는데도 거의 같았어요.",
    },
    {
      id: "verdict", label: "스킬별 판정", max: 98, unit: "개",
      bars: [count("도움이 됨", 4), count("뚜렷한 차이 없음", 92), count("해로움", 2)],
      title: "98개 중 92개는 뚜렷한 차이가 없었어요",
      body: "스킬마다 통계 검정을 해서 나눴어요. 효과가 0이라는 뜻이 아니라, 요구 사항 10개로는 차이를 확인하지 못했다는 뜻이에요.",
    },
    {
      id: "extremes", label: "차이가 가장 큰 둘", max: 100,
      bars: [
        percent("viper-configuration, 없음", 59.61, "none"),
        percent("viper-configuration, 있음", 77.3, "skill", "77.30%"),
        percent("asyncio-patterns, 없음", 83.2, "none", "83.20%"),
        percent("asyncio-patterns, 있음", 66.24, "skill"),
      ],
      title: "하나는 약 18%포인트 오르고, 하나는 약 17%포인트 내렸어요",
      body: "평균만 보면 이런 차이가 가려져요.",
    },
    {
      id: "first", label: "3월에 나온 1판", max: 100,
      bars: [percent("스킬 없음", 89.8, "none"), percent("스킬 있음", 91, "skill", "91.0%")],
      title: "1판은 1.2%포인트 차이",
      body: "스킬 49개를 한 가지 구성(Claude Code와 Haiku 4.5)으로 봤고, 스킬을 열지는 에이전트가 정했어요. 채점도 달라서 2판과 섞어 읽으면 안 돼요.",
    },
  ],
};

const ACUMEN: Trial = {
  id: "acumen",
  name: "acumen",
  setup: "스탠퍼드대와 scverse 등의 연구자들이 2026년 12월 16일에 올린 논문. 파이썬 패키지 decoupler 하나, 과제 8종, 에이전트 모델 7개를 썼어요. 스킬을 열지는 에이전트가 정했어요.",
  source: { label: "acumen 논문", href: "https://arxiv.org/abs/2612.27552v1" },
  views: [
    {
      id: "pass", label: "과제 성공률", max: 100,
      bars: [
        percent("스킬 없음", 54, "none"),
        percent("코드만 보고 쓴 초안 (Fable 5.1)", 59, "skill"),
        percent("코드만 보고 쓴 초안 (GPT-6 Astra)", 57, "skill"),
        percent("기록을 보며 고친 스킬 (Fable 5.1)", 93, "skill"),
        percent("기록을 보며 고친 스킬 (GPT-6 Astra)", 62, "skill"),
      ],
      title: "코드만 본 초안은 거의 그대로, 고친 스킬은 93%와 62%",
      body: "초안과 스킬 없음의 차이는 통계로 뚜렷하지 않았어요. 고친 스킬은 초안을 이어 쓴 것이 아니라 작업 기록까지 보고 새로 시작한 거예요. 고친 뒤의 결과는 어떤 모델이 고쳤는지에 따라 크게 갈렸어요.",
    },
    {
      id: "open", label: "스킬을 연 비율", max: 100,
      bars: [
        percent("코드만 보고 쓴 초안 (Fable 5.1)", 45, "skill"),
        percent("코드만 보고 쓴 초안 (GPT-6 Astra)", 46, "skill"),
        percent("기록을 보며 고친 스킬 (Fable 5.1)", 85, "skill"),
        percent("기록을 보며 고친 스킬 (GPT-6 Astra)", 56, "skill"),
      ],
      title: "초안은 절반 넘게 열리지 않았어요",
      body: "준비해 준 스킬 하나를 에이전트가 연 실행의 비율이에요. 깔아 둔 스킬 여러 개 가운데 몇 개가 열렸는지가 아니에요.",
    },
    {
      id: "models", label: "처음 점수가 낮던 둘", max: 100,
      bars: [
        percent("Haiku 4.5, 없음", 15, "none"),
        percent("Haiku 4.5, 있음", 81, "skill"),
        percent("GPT-6 Luna, 없음", 24, "none"),
        percent("GPT-6 Luna, 있음", 71, "skill"),
      ],
      title: "많이 틀리던 두 모델도 크게 올랐어요",
      body: "Fable 5.1이 고친 스킬을 썼을 때예요. 나머지 다섯 모델은 53~74%에서 모두 100%가 됐어요.",
    },
  ],
};

/** 여는 단계, 내용, 둘 다를 본 순서 */
export const TRIALS: readonly Trial[] = [VERCEL, BENCH, ACUMEN];

/** 축 전체를 100으로 볼 때 막대가 차지하는 폭 */
export const barShare = ({ value }: TrialBar, { max }: TrialView) => (value / max) * 100;

/** 스킬 없음이 하나뿐인 조건에서만 견줄 선을 긋는다 */
export function baselineOf(view: TrialView): number | null {
  const none = view.bars.filter(({ kind }) => kind === "none");
  return none.length === 1 ? barShare(none[0], view) : null;
}

/** 표와 RSS 에 싣는 모든 값 */
export const trialRows = () =>
  TRIALS.flatMap(({ name, views }) => views.flatMap(({ label: view, bars }) => bars.map(({ label, text }) => ({ trial: name, view, label, text }))));

export interface Stop { name: string; what: string }

export const STOPS: readonly Stop[] = [
  { name: "목록", what: "이름과 설명이 보여요" },
  { name: "고르기", what: "지금 할 일과 맞는지 정해요" },
  { name: "본문", what: "SKILL.md 전체를 읽어요" },
  { name: "도움", what: "없을 때보다 결과가 나아요" },
];

export interface Scene {
  pick: string;
  /** 막힌 단계의 번호. 끝까지 가면 null */
  blockedAt: number | null;
  title: string;
  evidence: string;
  todo: string;
}

export const SCENES: readonly Scene[] = [
  {
    pick: "설명이 빠졌어요",
    blockedAt: 0,
    title: "목록에 이름만 남았어요",
    evidence: "Claude Code는 스킬이 많아 목록의 글자 예산을 넘으면 덜 쓰는 스킬의 설명부터 빼요. 이름은 남지만 고를 단서가 줄어요.",
    todo: "/doctor 와 /context 로 목록의 크기를 보고, 안 쓰는 스킬을 끄세요.",
  },
  {
    pick: "안 열려요",
    blockedAt: 1,
    title: "보고도 열지 않았어요",
    evidence: "Vercel 실험에서는 56%, acumen에서 코드만 보고 쓴 초안은 절반 넘게 여기서 멈췄어요.",
    todo: "설명에 내가 실제로 부탁할 때 쓰는 말을 넣고, 새 대화에서 다시 부탁해 보세요. 급하면 /스킬이름 으로 직접 여세요.",
  },
  {
    pick: "열려도 그대로예요",
    blockedAt: 3,
    title: "읽었지만 달라지지 않았어요",
    evidence: "SWE-Skills-Bench 2판은 스킬을 모두 열어 줬지만 98개 중 92개에서 뚜렷한 차이가 없었어요.",
    todo: "같은 부탁을 스킬을 끄고도 해 보세요. 결과가 같으면 고치거나 지울 후보예요.",
  },
  {
    pick: "도움이 돼요",
    blockedAt: null,
    title: "열렸고, 결과도 나아졌어요",
    evidence: "acumen에서 Fable 5.1이 고친 스킬은 85%에서 열렸고 성공률은 54%에서 93%가 됐어요.",
    todo: "모델이나 도구의 판이 바뀌면 다시 견줘 보세요.",
  },
];

export type StopState = "passed" | "blocked" | "unreached";
export const STOP_WORDS: Record<StopState, string> = { passed: "지나감", blocked: "여기서 막힘", unreached: "못 감" };

export function stopState(index: number, blockedAt: number | null): StopState {
  if (blockedAt === null || index < blockedAt) return "passed";
  return index === blockedAt ? "blocked" : "unreached";
}
