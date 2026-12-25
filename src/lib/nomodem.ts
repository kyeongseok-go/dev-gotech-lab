/** NoModem 해설 글 도판의 계산과 글. 숫자의 출처는 글 본문에 이어 두었다 */

/* ── (가) 전파를 숫자로 ─────────────────────────────── */

/** LTE 밴드 1 의 내려오는 주파수 가운데 하나 */
export const CARRIER_HZ = 2_140_000_000;
/** LTE 부반송파 간격. 기호 하나의 길이는 이 값의 역수(약 67마이크로초)다 */
export const SUBCARRIER_HZ = 15_000;
/** 기호 하나를 그림에서 나눠 보는 칸 수. 실제 표본은 훨씬 촘촘하다 */
export const STEPS = 16;
const START_DEGREES = 45;
const EDGE = 1e-9;

export interface Iq {
  i: number;
  q: number;
}

/** 시계가 ppm 만큼 빠를 때 기호 하나 동안 점이 도는 각도 */
export const driftDegrees = (ppm: number) => (CARRIER_HZ * ppm * 1e-6 * 360) / SUBCARRIER_HZ;

/** step 번째에 읽은 점. 받는 쪽 시계가 빠르면 점은 시계 방향으로 밀린다 */
export function iqAt(ppm: number, step: number): Iq {
  const radians = ((START_DEGREES - (driftDegrees(ppm) * step) / STEPS) * Math.PI) / 180;
  return { i: Math.cos(radians), q: Math.sin(radians) };
}

/** 점이 놓인 자리를 두 비트로 읽는다 (3GPP TS 36.211 표 7.1.2-1, QPSK) */
export const bitsOf = ({ i, q }: Iq) => `${i < -EDGE ? 1 : 0}${q < -EDGE ? 1 : 0}`;

/**
 * 기호가 끝날 때 보낸 00 이 어떻게 읽히는지.
 * lucky: 한 바퀴쯤 돌아 00 자리에 다시 왔을 뿐, 맞게 읽은 것이 아니다
 */
export function readingOf(ppm: number): "still" | "kept" | "lucky" | "wrong" {
  if (ppm === 0) return "still";
  if (bitsOf(iqAt(ppm, STEPS)) !== "00") return "wrong";
  return driftDegrees(ppm) > 180 ? "lucky" : "kept";
}

/* ── (나) 4ms 시간표 ────────────────────────────────── */

/** 부탁을 받은 칸에서 답하는 칸까지. FDD 의 기본값이다 (3GPP TS 36.213 8.0. 짧은 처리 시간 설정이면 3) */
export const REPLY_AFTER = 4;
/** 시간표에 그리는 길이(ms) */
export const SPAN = 10;
/** 1ms마다 부탁이 올 때 그리는 부탁 수. 답하는 칸이 모두 시간표 안에 들어온다 */
export const MANY_JOBS = SPAN - REPLY_AFTER;

export interface Job {
  askedAt: number;
  startsAt: number;
  endsAt: number;
  replyAt: number;
  isOnTime: boolean;
}

/** 일꾼 하나가 부탁을 온 순서대로 처리한다. 앞의 일이 안 끝났으면 기다린다 */
export function schedule(workMs: number, count: number): readonly Job[] {
  return Array.from({ length: count }).reduce<readonly Job[]>((done, _, askedAt) => {
    const startsAt = Math.max(askedAt, done.at(-1)?.endsAt ?? 0);
    const endsAt = startsAt + workMs;
    const replyAt = askedAt + REPLY_AFTER;
    return [...done, { askedAt, startsAt, endsAt, replyAt, isOnTime: endsAt <= replyAt }];
  }, []);
}

/* ── (다) 접속 여덟 단계 ────────────────────────────── */

export type Way = "down" | "up" | "both" | "none";

export interface SignInStep {
  title: string;
  body: string;
  /** down: 기지국 → 칩, up: 칩 → 기지국 */
  way: Way;
  /** 이 단계에서 새로 손에 넣는 것 */
  gain?: string;
}

export const SIGN_IN: readonly SignInStep[] = [
  { title: "기지국 찾기", way: "down", gain: "시각", body: "몇 ms 동안 전파를 녹음하고, 기지국이 되풀이해 보내는 신호를 찾아요. 여기서 시각을 맞추고 주파수가 얼마나 어긋났는지 재요." },
  { title: "방송 읽기", way: "down", gain: "기지국 설정", body: "기지국이 누구에게나 알리는 설정을 읽어요. 여기까지는 듣기만 해요." },
  { title: "두드리기", way: "up", body: "처음으로 말을 걸어요. 아직 이름도 자리도 없어서, 약속된 짧은 신호로 문만 두드려요." },
  { title: "첫 답 받기", way: "down", gain: "임시 번호", body: "기지국이 임시 번호, 시각을 얼마나 고칠지, 말해도 되는 자리를 알려 줘요." },
  { title: "연결 부탁하기", way: "both", gain: "연결", body: "받은 자리에 연결해 달라고 보내요. 기지국은 연결 설정으로 답해요." },
  { title: "신분 확인", way: "both", gain: "암호화와 IP 주소", body: "통신망이 SIM을 확인하고, 암호화를 켜고, 인터넷 주소를 줘요. 여기서 SIM은 카드가 아니라 파일이에요." },
  { title: "주고받기", way: "both", gain: "데이터", body: "1ms마다 나에게 온 데이터나 보낼 자리가 있는지 봐요. 받으면 받았다고 답하고, 밀린 패킷을 보내요." },
  { title: "끊기고 다시 붙기", way: "none", body: "기지국이 연결을 놓거나, 패킷을 끝내 잃어버리거나, 답이 오지 않으면 끝나요. 그러면 처음부터 다시 접속해요." },
];

/** 이 순번부터는 송신을 해야 이어지는 구간이다(받기만 하는 단계도 끼어 있다). 받기 전용 스캐너는 그 앞에서 멈춘다 */
export const FIRST_TRANSMIT = SIGN_IN.findIndex(({ way }) => way !== "down");

/** step 까지 와서 손에 쥔 것. 마지막 단계에서는 모두 놓는다 */
export const heldAt = (step: number): readonly string[] =>
  step === SIGN_IN.length - 1 ? [] : SIGN_IN.slice(0, step + 1).flatMap(({ gain }) => gain ?? []);

const READ_START_MS = 2500;
const READ_CHAR_MS = 100;
/** 자동으로 넘기기 전에 기다리는 시간. 글이 길수록 오래 둔다 */
export const readingMs = ({ title, body }: Pick<SignInStep, "title" | "body">) => READ_START_MS + (title.length + body.length) * READ_CHAR_MS;
