"use client";

import { type ReactNode, useEffect, useId, useState } from "react";
import { glanceTimes, isSeen, isShowing, lastGlance, missChance } from "@/lib/glance";

const SPAN = 12;
/** 알림이 뜨는 시각. 간격을 바꿔도 비교가 되도록 고정한다 */
const POPUP_AT = 4.4;

/** 처음 보이는 시각. 세 화면이 서로 다르게 보이는 순간을 고른다 */
const START_AT = 5;
/** 12초를 6초에 보여 준다 */
const SPEED = 2;

const at = (seconds: number) => `${(seconds / SPAN) * 100}%`;

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function Slider({ label, value, onChange, ...range }: SliderProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between gap-3 text-[15px] text-on-surface-variant">
        {label} <output htmlFor={id} aria-live="off" className="whitespace-nowrap font-code tabular text-on-surface">{value.toFixed(1)}초</output>
      </label>
      <input id={id} type="range" value={value} {...range} aria-valuetext={`${value.toFixed(1)}초`}
        onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-8 w-full cursor-pointer accent-[var(--do-primary)]" />
    </div>
  );
}

/** 모델이 지금 알고 있는 화면. 알림이 찍혔을 때만 알림이 보인다 */
function MiniScreen({ hasPopup }: { hasPopup: boolean }) {
  return (
    <svg viewBox="0 0 72 50" aria-hidden className="w-[72px] shrink-0">
      <rect x="1" y="1" width="70" height="48" className="ink-line" />
      <path d="M1 9h70M8 18h34M8 25h44M8 32h28" className="ink-line" opacity="0.6" />
      {hasPopup && (
        <g>
          <rect x="22" y="16" width="44" height="24" className="mark-fill" />
          <path d="M28 24h24M28 31h14" className="stage-on-mark-line" />
        </g>
      )}
    </svg>
  );
}

interface LaneProps {
  name: string;
  detail: ReactNode;
  popup: number;
  now: number;
  hasPopup: boolean;
  children?: ReactNode;
}

function Lane({ name, detail, popup, now, hasPopup, children }: LaneProps) {
  return (
    <li className="border-b border-hairline py-4 last:border-b-0">
      <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-[15px]">
        <span className="font-semibold text-on-surface">{name}</span>
        <span className="text-on-surface-variant">{detail}</span>
      </p>
      <div className="mt-3 flex items-end gap-4">
        <MiniScreen hasPopup={hasPopup} />
        <div aria-hidden className="relative h-9 grow border-b border-on-surface">
          <span className="absolute inset-y-0 bg-primary-container" style={{ left: at(POPUP_AT), width: at(popup) }} />
          {children}
          <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-do-primary" style={{ left: at(now) }} />
        </div>
      </div>
    </li>
  );
}

/** 화면을 얼마나 자주 보느냐에 따라 잠깐 뜬 알림을 놓치는지 만져 보는 도구 */
export function GlanceLab() {
  const [popup, setPopup] = useState(2);
  const [turn, setTurn] = useState(4);
  const [now, setNow] = useState(START_AT);
  const [isPlaying, setIsPlaying] = useState(false);

  // 끝까지 가면 저절로 멈춘 것으로 본다
  const isRunning = isPlaying && now < SPAN;

  useEffect(() => {
    if (!isRunning) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      const elapsed = ((time - last) / 1000) * SPEED;
      last = time;
      setNow((t) => Math.min(SPAN, t + Math.max(0, elapsed)));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [isRunning]);

  const togglePlay = () => {
    if (!isRunning && now >= SPAN) setNow(0);
    setIsPlaying(!isRunning);
  };
  const scrub = (t: number) => {
    setIsPlaying(false);
    setNow(t);
  };

  const rows = [
    { name: "한 번 판단할 때마다 1장", interval: turn },
    { name: "1초마다 1장", interval: 1 },
  ];
  const isPopupNow = isShowing(now, POPUP_AT, popup);

  return (
    <figure className="my-8 border border-hairline" aria-label="화면을 보는 간격과 놓치는 알림">
      <figcaption className="flex items-center justify-between gap-4 border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        재생해 보세요. 작은 화면은 모델이 지금 알고 있는 화면이에요
        <button type="button" className="stage-control px-3" onClick={togglePlay}>{isRunning ? "멈춤" : "재생"}</button>
      </figcaption>
      <div className="grid gap-4 border-b border-hairline px-4 py-4 sm:grid-cols-3 sm:gap-6">
        <Slider label="알림이 떠 있는 시간" value={popup} min={0.2} max={6} step={0.2} onChange={setPopup} />
        <Slider label="판단과 클릭에 드는 시간" value={turn} min={1} max={8} step={0.5} onChange={setTurn} />
        <Slider label="지금 시각" value={now} min={0} max={SPAN} step={0.1} onChange={scrub} />
      </div>
      <ul className="px-4 py-2">
        <Lane name="실제 화면" detail={isPopupNow ? "알림이 떠 있어요" : "알림이 없어요"} popup={popup} now={now} hasPopup={isPopupNow} />
        {rows.map(({ name, interval }) => {
          const seen = isSeen(interval, POPUP_AT, popup);
          return (
            <Lane
              key={name} name={name} popup={popup} now={now}
              hasPopup={isShowing(lastGlance(interval, now), POPUP_AT, popup)}
              detail={
                <>
                  이번에는 <strong className={seen ? "text-on-surface" : "text-do-primary"}>{seen ? "봤어요" : "놓쳤어요"}</strong>
                  {" · "}아무 때나 뜨면 놓칠 확률 {Math.round(missChance(interval, popup) * 100)}%
                </>
              }
            >
              {glanceTimes(interval, SPAN).map((t) => (
                <span key={t} className="absolute bottom-0 h-5 w-0.5 -translate-x-1/2 bg-on-surface" style={{ left: at(t) }} />
              ))}
            </Lane>
          );
        })}
        <Lane name="끊기지 않는 영상" detail="일하는 동안에도 계속 봐요" popup={popup} now={now} hasPopup={isPopupNow}>
          <span className="absolute inset-x-0 bottom-0 h-5 bg-[repeating-linear-gradient(90deg,var(--do-on-surface)_0_2px,transparent_2px_5px)]" />
        </Lane>
      </ul>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        가로축은 12초, 짧은 눈금은 화면을 찍는 순간, 색칠한 구간은 알림이 떠 있는 시간이에요. 간격만으로 계산한 그림이고 제품을 실측한 값이 아니에요.
      </p>
    </figure>
  );
}
