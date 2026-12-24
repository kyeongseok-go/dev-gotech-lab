"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface SlideRailProps {
  /** 장마다의 질문 — 목차 글자와 장 수로 쓴다 */
  titles: string[];
  label: string;
  /** 목차 아래에 둘 것 (원문 링크 등) */
  action?: ReactNode;
  children: ReactNode;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** 넘기는 중인 장에 거의 닿았다고 보는 거리(px) */
const ARRIVED = 4;

/** 레일에서 장 하나가 차지하는 폭(간격 포함) */
function stepOf(rail: HTMLElement): number {
  const slides = rail.querySelectorAll<HTMLElement>("[data-slide]");
  return slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : rail.clientWidth;
}

/** 스크롤 위치에서 현재 장을 읽고, 버튼·키보드·목차로 옮긴다 */
function useSlides(count: number) {
  const railRef = useRef<HTMLDivElement>(null);
  /** 부드럽게 옮겨 가는 중인 목적지 — 빠르게 여러 번 눌러도 누른 만큼 간다 */
  const heading = useRef<number | null>(null);
  const [current, setCurrent] = useState(0);

  const measure = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    const step = stepOf(rail);
    setCurrent(Math.max(0, Math.min(count - 1, Math.round(rail.scrollLeft / step))));
    if (heading.current !== null && Math.abs(rail.scrollLeft - heading.current * step) < ARRIVED) heading.current = null;
  }, [count]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    let frame = 0;
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
    };
    // 손으로 직접 밀거나 굴리면 버튼이 정한 목적지는 잊는다
    const release = () => { heading.current = null; };
    measure();
    rail.addEventListener("scroll", onScroll, { passive: true });
    rail.addEventListener("pointerdown", release, { passive: true });
    rail.addEventListener("wheel", release, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      rail.removeEventListener("scroll", onScroll);
      rail.removeEventListener("pointerdown", release);
      rail.removeEventListener("wheel", release);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [measure]);

  const goTo = (index: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const target = Math.max(0, Math.min(count - 1, index));
    heading.current = target;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: target * stepOf(rail), behavior: reduce ? "auto" : "smooth" });
  };
  const goBy = (dir: -1 | 1) => goTo((heading.current ?? current) + dir);

  return { railRef, current, goTo, goBy };
}

/**
 * 한 번에 한 장씩 보는 슬라이드. 넘기기: 옆으로 밀기(네이티브 스크롤 스냅) · ← → Home End · 이전/다음 버튼 · 목차.
 * 현재 위치는 목차 강조와 "02 / 04" 숫자로 보인다. 모션 줄이기 설정이면 바로 이동한다.
 */
export function SlideRail({ titles, label, action, children }: SlideRailProps) {
  const count = titles.length;
  const { railRef, current, goTo, goBy } = useSlides(count);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    // 목차 아래의 링크에 초점이 있으면 Home·End 는 원래대로 페이지를 움직인다
    if (e.target instanceof Element && e.target.closest(".cn-action")) return;
    const move: Record<string, () => void> = {
      ArrowLeft: () => goBy(-1),
      ArrowRight: () => goBy(1),
      Home: () => goTo(0),
      End: () => goTo(count - 1),
    };
    if (!move[e.key]) return;
    e.preventDefault();
    move[e.key]();
  };

  return (
    <div className="cn-stage" onKeyDown={onKeyDown}>
      <ol className="cn-index" aria-label="카드 목차">
        {titles.map((title, i) => (
          <li key={title}>
            <button type="button" onClick={() => goTo(i)} aria-current={i === current ? "step" : undefined} data-seen={i <= current || undefined}>
              <span className="cn-index-no">{pad(i + 1)}</span>
              <span className="cn-index-title">{title}</span>
            </button>
          </li>
        ))}
      </ol>
      <div ref={railRef} tabIndex={0} role="region" aria-label={label} className="cn-rail">
        <ol>{children}</ol>
      </div>
      <div className="cn-controls">
        <p className="font-code text-xs tabular text-on-surface-muted" aria-live="polite">
          <span className="text-on-surface">{pad(current + 1)}</span> / {pad(count)}
          <span className="sr-only"> {titles[current]}</span>
          <span aria-hidden className="ml-3 hidden lg:inline">← → 키로도 넘길 수 있어요</span>
        </p>
        {/* disabled 로 막으면 마지막 장에서 초점이 사라진다 — 상태만 알리고 눌러도 제자리다 */}
        <div className="flex gap-2">
          <button type="button" className="btn-square" onClick={() => goBy(-1)} aria-disabled={current === 0} aria-label="이전 장">
            <ArrowLeft aria-hidden size={16} />
          </button>
          <button type="button" className="btn-square" onClick={() => goBy(1)} aria-disabled={current === count - 1} aria-label="다음 장">
            <ArrowRight aria-hidden size={16} />
          </button>
        </div>
      </div>
      {action && <div className="cn-action">{action}</div>}
    </div>
  );
}
