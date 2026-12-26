/** TinyASR 해설 글의 둘째 도판 값. 틀린 글자 수는 150문장을 실제로 채점한 결과이고, 비율은 여기서 나눈다 */
import type { Rules } from "./asr-score";

export type ModelId = "tinyasr" | "whisper-base" | "whisper-tiny";

interface Model {
  id: ModelId;
  name: string;
  /** 규칙 여덟 가지의 틀린 글자 수. 차례는 {@link COMBOS} 와 같다 */
  errors: readonly number[];
  /** 같은 차례의 정답 글자 수. 숫자를 읽는 법에 따라 조금씩 다르다 */
  lengths: readonly number[];
}

export const RULE_NAMES: Readonly<Record<keyof Rules, string>> = { spaces: "띄어쓰기", romans: "괄호 속 로마자", digits: "숫자 표기" };
export const COMBOS: readonly Rules[] = Array.from({ length: 8 }, (_, bits) => ({ spaces: Boolean(bits & 1), romans: Boolean(bits & 2), digits: Boolean(bits & 4) }));

export const MODELS: readonly Model[] = [
  /* 자료 시작 */
  { id: "tinyasr", name: "TinyASR", errors: [181, 279, 337, 441, 196, 295, 352, 457], lengths: [7090, 9232, 7256, 9404, 7087, 9230, 7253, 9402] },
  { id: "whisper-base", name: "Whisper Base", errors: [649, 815, 791, 964, 660, 828, 802, 977], lengths: [7090, 9232, 7256, 9404, 7087, 9230, 7253, 9402] },
  { id: "whisper-tiny", name: "Whisper Tiny", errors: [956, 1172, 1103, 1328, 974, 1189, 1121, 1345], lengths: [7093, 9235, 7259, 9407, 7087, 9230, 7253, 9402] },
  /* 자료 끝 */
];

export interface Sample {
  id: string;
  name: string;
  truth: string;
  heard: string;
}

/** TinyASR(빔 4)이 소음 없는 녹음에서 실제로 적은 글 */
export const SAMPLES: readonly Sample[] = [
  /* 예문 시작 */
  { id: "roman", name: "비슈케크", truth: "한 목격자는 사람들이 무리를 이루어 거리를 배회하고 물품을 약탈하는 것으로 보아 비슈케크(Bishkek)가 \"무정부\"상태로 빠지고 있다고 묘사하였습니다.", heard: "한 목격자는 사람들이 물의를 이루어 거리를 배회하고 물품을 약탈하는 것으로 보아 비슈케크가 무정부 상태로 빠지고 있다고 묘사하였습니다." },
  { id: "number", name: "4만 명", truth: "아피아는 사모아의 수도다. 이 마을은 우폴루 섬에 있으며 인구는 4만 명이 조금 안 된다.", heard: "아피아는 사무와의 수도다 이 마을은 우플루 섬에 있으며 인근은 사만 명이 조금 안 된다." },
  { id: "swapo", name: "나미비아", truth: "집권당인 서아프리카 인민 기구(SWAPO)도 의회 선거에서 과반수를 유지했습니다.", heard: "집권당인 서아프리카 인민기구 SWAPO도 의회 선거에서 과반수를 유지했습니다." },
  /* 예문 끝 */
];

const indexOf = (rules: Rules) => COMBOS.findIndex((one) => one.spaces === rules.spaces && one.romans === rules.romans && one.digits === rules.digits);
export const totalOf = ({ errors, lengths }: Model, rules: Rules) => errors[indexOf(rules)] / lengths[indexOf(rules)];
export const percent = (rate: number) => `${(rate * 100).toFixed(1)}%`;
/** 막대의 끝. 여덟 규칙과 세 모델에서 가장 나쁜 점수다 */
export const STRICTEST_SHARE = Math.max(...MODELS.flatMap((model) => COMBOS.map((rules) => totalOf(model, rules))));

export const explainScore = (errors: number, length: number) => `이 문장은 ${length}자 중 ${errors}자가 틀려 ${percent(errors / length)}예요.`;

export const SCORE_NOTE = "소음 없는 녹음 150문장을 직접 돌린 결과예요. 낮을수록 좋아요. 문장부호는 늘 빼고 채점했어요. 문장은 FLEURS(CC BY 4.0)의 한국어 시험용 묶음에서 왔어요.";
export const SCORE_COLUMNS = [...Object.values(RULE_NAMES), ...MODELS.map(({ name }) => name)];

export function scoreRows(): { key: string; cells: string[] }[] {
  const mark = (counted: boolean) => (counted ? "틀림" : "봐줌");
  return COMBOS.map((rules, i) => ({ key: String(i), cells: [mark(rules.spaces), mark(rules.romans), mark(rules.digits), ...MODELS.map((model) => percent(totalOf(model, rules)))] }));
}
