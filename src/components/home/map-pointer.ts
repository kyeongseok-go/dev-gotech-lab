import { flushSync } from "react-dom";
import type { SceneSpots } from "@/lib/graph/home-scene";

interface Picked {
  /** 없으면 -1 */
  point: number;
  pillar: number;
}

interface Handlers {
  spots: () => SceneSpots;
  tag: HTMLAnchorElement;
  /** 지금 제목이 떠 있는 점 */
  pinned: () => number;
  opensAtOnce: boolean;
  onHover: (picked: Picked) => void;
  onPillar: (index: number) => void;
  onGrab: () => void;
  onDrag: (dx: number, dy: number) => void;
  /** 놓는 순간의 속도(px/초) */
  onRelease: (vx: number, vy: number) => void;
}

const DRAG_SLOP = 6;
const REACH = { mouse: 14, touch: 24 } as const;
/** 놓기 전 이만큼 멈춰 있었으면 던진 것이 아니다 */
const STILL_MS = 70;
const NONE: Picked = { point: -1, pillar: -1 };

function pick({ heads, beads }: SceneSpots, x: number, y: number, reach: number): Picked {
  const nearest = (list: SceneSpots["heads"]) =>
    list.reduce((best, p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      return d < best.d ? { i, d } : best;
    }, { i: -1, d: reach });
  const [bead, head] = [nearest(beads), nearest(heads)];
  if (bead.i < 0 && head.i < 0) return NONE;
  return bead.i >= 0 && (head.i < 0 || bead.d <= head.d) ? { point: bead.i, pillar: -1 } : { point: -1, pillar: head.i };
}

/** 끌기·짚기·누르기를 구분한다. 터치의 세로 움직임은 touch-action 으로 페이지 스크롤에 남는다 */
export function trackPointer(stage: HTMLElement, h: Handlers) {
  let press: { id: number; x: number; y: number; at: number; vx: number; vy: number; hasMoved: boolean } | null = null;
  let isAfterDrag = false;
  const events = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(name: K, fn: (e: HTMLElementEventMap[K]) => void, capture = false) =>
    stage.addEventListener(name, fn, { signal: events.signal, capture });

  const locate = (e: MouseEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const isOnControl = (e: Event) => (e.target as Element).closest("button, a") !== null;

  on("pointerdown", (e) => {
    isAfterDrag = false;
    if (press && press.id !== e.pointerId) {
      // 두 번째 손가락이 닿으면 확대 동작이다. 이미 돌리는 중이 아니면 놓아준다
      if (!press.hasMoved) press = null;
      return;
    }
    // Ctrl+클릭은 macOS 에서 메뉴를 열고 pointerup 이 오지 않을 수 있다
    if (e.button !== 0 || e.ctrlKey || h.tag.contains(e.target as Node)) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, vx: 0, vy: 0, hasMoved: false };
  });
  on("pointermove", (e) => {
    // 도판 밖에서 버튼을 놓으면 pointerup 을 받지 못한다. 눌린 버튼이 없으면 끌기는 끝난 것이다
    if (press?.id === e.pointerId && e.pointerType === "mouse" && e.buttons === 0) end(e, true);
    if (press?.id === e.pointerId) {
      const [dx, dy] = [e.clientX - press.x, e.clientY - press.y];
      if (!press.hasMoved) {
        if (Math.hypot(dx, dy) < DRAG_SLOP) return;
        // 손가락이 세로로 먼저 움직이면 페이지를 넘기는 중이다. 모형은 하던 대로 둔다
        if (e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx)) {
          press = null;
          return;
        }
        press.hasMoved = true;
        stage.setPointerCapture(e.pointerId);
        stage.dataset.grabbed = "";
        h.onHover(NONE);
        h.onGrab();
      }
      const dt = Math.max(1, e.timeStamp - press.at) / 1000;
      const blend = (v: number, now: number) => v * 0.6 + now * 0.4;
      press = { ...press, x: e.clientX, y: e.clientY, at: e.timeStamp, vx: blend(press.vx, dx / dt), vy: blend(press.vy, dy / dt) };
      h.onDrag(dx, dy);
      return;
    }
    if (press || e.pointerType !== "mouse") return;
    const at = locate(e);
    const found = isOnControl(e) ? NONE : pick(h.spots(), at.x, at.y, REACH.mouse);
    stage.toggleAttribute("data-over", found !== NONE);
    h.onHover(found);
  });
  const end = (e: PointerEvent, wasCancelled: boolean) => {
    if (press?.id !== e.pointerId) return;
    const { hasMoved, at, vx, vy } = press;
    press = null;
    delete stage.dataset.grabbed;
    if (!hasMoved) return;
    isAfterDrag = true;
    const isThrown = !wasCancelled && e.timeStamp - at < STILL_MS;
    h.onRelease(isThrown ? vx : 0, isThrown ? vy : 0);
  };
  on("pointerup", (e) => end(e, false));
  on("pointercancel", (e) => end(e, true));
  on("pointerleave", (e) => {
    if (press || e.pointerType !== "mouse") return;
    stage.removeAttribute("data-over");
    h.onHover(NONE);
  });
  // 끌다가 이름표 위에서 놓아도 눌린 것으로 치지 않는다
  on("click", (e) => {
    const isKeyboard = e.detail === 0;
    const shouldSwallow = isAfterDrag && !isKeyboard;
    isAfterDrag = false;
    if (!shouldSwallow) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  on("click", (e) => {
    if (isOnControl(e)) return;
    const at = locate(e);
    const isMouse = (e as PointerEvent).pointerType === "mouse";
    const found = pick(h.spots(), at.x, at.y, isMouse ? REACH.mouse : REACH.touch);
    if (found.pillar >= 0) return h.onPillar(found.pillar);
    // 제목이 이미 떠 있으면 그 주소로 간다. 터치에서는 첫 번째 누름이 제목을 띄운다
    const isPinned = found.point === h.pinned();
    if (found.point >= 0 && (isPinned || h.opensAtOnce)) {
      // 제목 표의 주소가 이 점으로 바뀐 뒤에 눌러야 한다
      if (!isPinned) flushSync(() => h.onHover(found));
      const { ctrlKey, metaKey, shiftKey } = e;
      h.tag.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey }));
      return;
    }
    h.onHover(found);
  });

  return { isHeld: () => press?.hasMoved ?? false, stop: () => events.abort() };
}
