/**
 * 친구들이 모여드는 움직임의 계산. 고텍이가 먼저 서고, 친구들이 제자리 바로 옆에서 나타나 몇 걸음 걸어와 선다.
 * 화면은 cast-stage.tsx 가 그린다. 여기 값은 모두 p(0 아무도 없음 ~ 1 다 섬)로 정해져, 올리면 거꾸로 간다.
 */
interface Enter {
  /** 걷기 시작하고 다 서는 p */
  from: number;
  to: number;
  /** 옆에서 오는 거리. 제 폭의 % 이고 음수면 왼쪽에서 온다 */
  away: number;
  /** 걸음 수. 0 이면 떠서 온다 */
  steps: number;
  /** 들썩임(제 키의 %)과 기울기(도) */
  hop: number;
  tilt: number;
}

export const ENTER: Readonly<Record<string, Enter>> = {
  gotechy: { from: 0, to: 0.26, away: -26, steps: 2, hop: 0.7, tilt: 0.7 },
  weight: { from: 0.12, to: 0.46, away: -52, steps: 3, hop: 1.1, tilt: 1.5 },
  spirit: { from: 0.2, to: 0.5, away: 34, steps: 0, hop: 0, tilt: 0 },
  kid: { from: 0.26, to: 0.58, away: -78, steps: 4, hop: 1.5, tilt: 1.3 },
  mint: { from: 0.34, to: 0.68, away: 86, steps: 4, hop: 1.6, tilt: 1.7 },
  open: { from: 0.44, to: 0.76, away: 70, steps: 4, hop: 2.2, tilt: 1.6 },
  agent: { from: 0.52, to: 0.84, away: -72, steps: 5, hop: 2.4, tilt: 2 },
  token: { from: 0.6, to: 0.9, away: -64, steps: 3, hop: 4, tilt: 1.6 },
  bug: { from: 0.66, to: 1, away: 74, steps: 6, hop: 1.3, tilt: 1.4 },
};
/** 이름표는 다 서기 직전에 나타난다 */
export const NAME_LEAD = 0.06;
/** 민트가 고개를 갸웃하는 때 */
export const NOD = { from: 0.7, to: 1 } as const;

const FRAMES = 48;
const NOD_FRAMES = 24;
/** 그림자는 그림 폭의 88% 다(cast.css). 같은 거리를 가도록 % 를 늘린다 */
const SHADOW_WIDTH = 0.88;

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
/** 천천히 붙었다 천천히 준다 */
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
/** ease 의 빠르기. 가장 빠를 때 1 */
const speed = (t: number) => clamp((30 * t * t * (1 - t) * (1 - t)) / 1.875);

function figureAt({ away, steps, hop, tilt }: Enter, t: number): string {
  const e = ease(t);
  const x = away * (1 - e);
  if (steps === 0) {
    const arc = Math.sin(t * Math.PI);
    return `translate(${x}%, ${(1 - e) * 7 - arc * 5}%) rotate(${arc * 4}deg) scale(${0.86 + 0.14 * e})`;
  }
  const swing = Math.sin(e * steps * Math.PI);
  const pace = Math.min(1, speed(t) * 1.6);
  const lean = -Math.sign(away) * speed(t) * 1.1;
  return `translate(${x}%, ${-Math.abs(swing) * hop * pace}%) rotate(${swing * tilt * pace + lean}deg)`;
}

function shadowAt({ away, steps }: Enter, t: number): string {
  const e = ease(t);
  const width = steps ? 1 - Math.abs(Math.sin(e * steps * Math.PI)) * 0.08 : 0.7 + 0.3 * e;
  return `translateX(${(away * (1 - e)) / SHADOW_WIDTH}%) scaleX(${width})`;
}

export function walkFrames(enter: Enter): { figure: Keyframe[]; shadow: Keyframe[] } {
  const times = Array.from({ length: FRAMES + 1 }, (_, i) => i / FRAMES);
  const frames = (at: (enter: Enter, t: number) => string) => times.map((t) => ({ transform: at(enter, t), opacity: clamp(t / 0.3) }));
  return { figure: frames(figureAt), shadow: frames(shadowAt) };
}

export const nodFrames = (): Keyframe[] =>
  Array.from({ length: NOD_FRAMES + 1 }, (_, i) => i / NOD_FRAMES).map((t) => ({
    transform: `rotate(${Math.sin(t * Math.PI * 2) * 5 * Math.sin(t * Math.PI)}deg)`,
  }));

/** 무대가 화면 아래에서 올라온 만큼. 무대가 거의 다 올라오면 1 */
export const goalAt = (top: number, height: number, screen: number) =>
  clamp((screen * 0.86 - top) / (Math.min(height, screen * 0.9) + screen * 0.02));

export interface Pace { p: number; v: number }
const MAX_SPEED = 0.44;
/** 빠르게 내려도 제 걸음으로 따라간다. 다 따라가면 v 가 0 이 된다. dt 는 초 */
export function follow({ p, v }: Pace, goal: number, dt: number): Pace {
  const wanted = clamp((goal - p) * 5.5, -MAX_SPEED, MAX_SPEED);
  const nextV = v + (wanted - v) * Math.min(1, dt * 9);
  const nextP = clamp(p + nextV * dt);
  const hasArrived = Math.abs(goal - nextP) < 0.0008 && Math.abs(nextV) < 0.004;
  return hasArrived ? { p: goal, v: 0 } : { p: nextP, v: nextV };
}
