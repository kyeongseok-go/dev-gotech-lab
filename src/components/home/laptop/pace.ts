/** 조각 사이에 한 번 쉰다. 그만두었으면 던진다 */
export type Rest = () => Promise<void>;

/** 한가하지 않아도 이만큼 지나면 다음 조각으로 넘어간다 */
const IDLE_LIMIT_MS = 1000;
/** requestIdleCallback 이 없는 브라우저(사파리)에서 쉬는 시간 */
const NAP_MS = 60;

/**
 * 무거운 일을 조각내어 하는 걸음. 평소에는 브라우저가 한가할 때만 나아가고,
 * hurry 를 부르면 한 조각마다 화면을 그릴 틈만 주고 곧바로 잇는다.
 */
export function createPace(signal: AbortSignal) {
  let isHurried = false;
  let skip: () => void = () => undefined;
  const rest: Rest = () => new Promise((resolve, reject) => {
    const go = () => (signal.aborted ? reject(signal.reason) : resolve());
    skip = () => { setTimeout(go, 0); };
    if (isHurried || signal.aborted) skip();
    else if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(go, { timeout: IDLE_LIMIT_MS });
    else setTimeout(go, NAP_MS);
  });
  return {
    rest,
    hurry() {
      isHurried = true;
      skip();
    },
  };
}
