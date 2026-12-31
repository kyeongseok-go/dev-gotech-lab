"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { clamp, ENTER, follow, goalAt, NAME_LEAD, NOD, nodFrames, walkFrames, type Pace } from "./gather";

/** 무대가 이만큼 가까이 왔을 때만 스크롤을 듣는다. 첫 장면의 3D 가 도는 동안에는 아무 일도 하지 않는다 */
const NEAR = "25% 0px";
const LENGTH_MS = 1000;
const MAX_STEP_S = 0.05;

interface Track { animation: Animation; from: number; to: number }

function buildTracks(stage: HTMLElement): Track[] {
  const track = (target: Element | null, frames: Keyframe[], from: number, to: number): Track[] => {
    if (!target) return [];
    const animation = target.animate(frames, { duration: LENGTH_MS, fill: "both", easing: "linear" });
    animation.pause();
    return [{ animation, from, to }];
  };
  const walkers = [...stage.querySelectorAll<HTMLElement>(".cast-one")].flatMap((one) => {
    const enter = ENTER[one.dataset.id ?? ""];
    if (!enter) return [];
    const { figure, shadow } = walkFrames(enter);
    return [
      ...track(one.querySelector(".cast-walk"), figure, enter.from, enter.to),
      ...track(one.querySelector(".cast-shadow"), shadow, enter.from, enter.to),
      ...track(one.querySelector(".cast-name"), [{ opacity: 0 }, { opacity: 1 }], enter.to - NAME_LEAD, enter.to),
    ];
  });
  return [...walkers, ...track(stage.querySelector(".mint-head"), nodFrames(), NOD.from, NOD.to)];
}

/** 스크롤에 맞춰 친구들을 불러 모은다. 돌려준 함수를 부르면 모두 제자리에 선 처음 모습으로 돌아간다 */
function gather(stage: HTMLElement): () => void {
  const stop = new AbortController();
  let listening: AbortController | null = null;
  let tracks: Track[] = [];
  let pace: Pace = { p: 0, v: 0 };
  let [raf, last] = [0, 0];

  /** 키보드로 고르는 중에는 다 서 있어야 어디를 골랐는지 보인다 */
  const goal = () => {
    if (stage.querySelector(".cast-pick:focus-visible")) return 1;
    const { top, height } = stage.getBoundingClientRect();
    return goalAt(top, height, window.innerHeight);
  };
  const show = () => {
    for (const { animation, from, to } of tracks) {
      const time = clamp((pace.p - from) / (to - from)) * LENGTH_MS;
      if (animation.currentTime !== time) animation.currentTime = time;
    }
  };
  const jump = () => { pace = { p: goal(), v: 0 }; show(); };
  const tick = (now: number) => {
    const to = goal();
    pace = follow(pace, to, Math.min(MAX_STEP_S, last ? (now - last) / 1000 : 0.016));
    show();
    const isMoving = pace.p !== to || pace.v !== 0;
    last = isMoving ? now : 0;
    raf = isMoving ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const rest = () => { cancelAnimationFrame(raf); [raf, last] = [0, 0]; listening?.abort(); listening = null; };

  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) { rest(); if (tracks.length) jump(); return; }
    if (!tracks.length) { tracks = buildTracks(stage); jump(); }
    if (listening) return;
    listening = new AbortController();
    const { signal } = listening;
    window.addEventListener("scroll", wake, { passive: true, signal });
    window.addEventListener("resize", wake, { signal });
    wake();
  }, { rootMargin: NEAR });
  near.observe(stage);
  stage.addEventListener("focusin", () => { if (tracks.length && goal() === 1) jump(); }, { signal: stop.signal });
  stage.addEventListener("focusout", () => { if (listening) wake(); }, { signal: stop.signal });

  return () => { near.disconnect(); stop.abort(); rest(); for (const { animation } of tracks) animation.cancel(); };
}

/** 친구들이 서는 무대. 서버가 보낸 모습은 모두 서 있고, 움직임을 줄이지 않는 창에서만 스크롤에 맞춰 모여든다 */
export function CastStage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let leave: (() => void) | null = null;
    const apply = () => { leave?.(); leave = calm.matches ? null : gather(stage); };
    apply();
    calm.addEventListener("change", apply);
    return () => { calm.removeEventListener("change", apply); leave?.(); };
  }, []);
  return <div ref={ref} className="cast-stage">{children}</div>;
}
