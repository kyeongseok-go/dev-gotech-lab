/** 화면을 띄엄띄엄 볼 때 잠깐 뜬 알림을 보는지 계산한다. 첫 장은 0초에 찍는다고 둔다 */

/** 0초부터 span 초까지 찍는 시각 */
export function glanceTimes(interval: number, span: number): number[] {
  return Array.from({ length: Math.floor(span / interval + 1e-9) + 1 }, (_, i) => i * interval);
}

/** start 초에 떠서 length 초 머문 알림이 한 장에라도 찍히는가 */
export function isSeen(interval: number, start: number, length: number): boolean {
  return Math.ceil(start / interval - 1e-9) * interval <= start + length + 1e-9;
}

/** 알림이 아무 때나 뜬다고 할 때 놓칠 확률(0~1) */
export function missChance(interval: number, length: number): number {
  return Math.max(0, 1 - length / interval);
}

/** t 초에 모델이 갖고 있는 가장 최근 사진이 찍힌 시각 */
export function lastGlance(interval: number, t: number): number {
  return Math.floor(t / interval + 1e-9) * interval;
}

/** start 초에 떠서 length 초 머문 알림이 t 초에 떠 있는가 */
export function isShowing(t: number, start: number, length: number): boolean {
  return t >= start - 1e-9 && t <= start + length + 1e-9;
}
