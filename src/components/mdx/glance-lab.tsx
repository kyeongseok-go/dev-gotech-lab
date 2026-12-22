"use client";

import { useId, useState } from "react";
import { glanceTimes, isSeen, missChance } from "@/lib/glance";

const SPAN = 12;
/** 알림이 뜨는 시각. 간격을 바꿔도 비교가 되도록 고정한다 */
const POPUP_AT = 4.4;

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
        {label} <output htmlFor={id} className="font-code tabular text-on-surface">{value.toFixed(1)}초</output>
      </label>
      <input id={id} type="range" value={value} {...range} aria-valuetext={`${value.toFixed(1)}초`}
        onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-8 w-full cursor-pointer accent-[var(--do-primary)]" />
    </div>
  );
}

/** 화면을 얼마나 자주 보느냐에 따라 잠깐 뜬 알림을 놓치는지 만져 보는 도구 */
export function GlanceLab() {
  const [popup, setPopup] = useState(2);
  const [turn, setTurn] = useState(4);
  const rows = [
    { name: "한 번 일할 때마다 1장", interval: turn },
    { name: "1초마다 1장", interval: 1 },
  ];

  return (
    <figure className="my-8 border border-hairline" aria-label="화면을 보는 간격과 놓치는 알림">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        직접 움직여 보세요. 잠깐 뜬 알림을 볼 수 있을까요?
      </figcaption>
      <div className="grid gap-4 border-b border-hairline px-4 py-4 sm:grid-cols-2 sm:gap-8">
        <Slider label="알림이 떠 있는 시간" value={popup} min={0.2} max={6} step={0.2} onChange={setPopup} />
        <Slider label="사진 한 장마다 일하는 시간" value={turn} min={1} max={8} step={0.5} onChange={setTurn} />
      </div>
      <ul className="px-4 py-2">
        {rows.map(({ name, interval }) => {
          const seen = isSeen(interval, POPUP_AT, popup);
          return (
            <li key={name} className="border-b border-hairline py-4">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-[15px]">
                <span className="font-semibold text-on-surface">{name}</span>
                <span className="text-on-surface-variant">
                  이번에는 <strong className={seen ? "text-on-surface" : "text-do-primary"}>{seen ? "봤어요" : "놓쳤어요"}</strong>
                  {" · "}아무 때나 뜨면 놓칠 확률 {Math.round(missChance(interval, popup) * 100)}%
                </span>
              </p>
              <div aria-hidden className="relative mt-3 h-7 border-b border-on-surface">
                <span className="absolute inset-y-0 bg-primary-container" style={{ left: at(POPUP_AT), width: at(popup) }} />
                {glanceTimes(interval, SPAN).map((t) => (
                  <span key={t} className="absolute bottom-0 h-4 w-0.5 -translate-x-1/2 bg-on-surface" style={{ left: at(t) }} />
                ))}
              </div>
            </li>
          );
        })}
        <li className="py-4">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-[15px]">
            <span className="font-semibold text-on-surface">끊기지 않는 영상</span>
            <span className="text-on-surface-variant">일하는 동안에도 계속 봐요</span>
          </p>
          <div aria-hidden className="relative mt-3 h-7 border-b border-on-surface">
            <span className="absolute inset-y-0 bg-primary-container" style={{ left: at(POPUP_AT), width: at(popup) }} />
            <span className="absolute inset-x-0 bottom-0 h-4 bg-[repeating-linear-gradient(90deg,var(--do-on-surface)_0_2px,transparent_2px_5px)]" />
          </div>
        </li>
      </ul>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        가로축은 12초, 세로 눈금은 화면을 찍는 순간, 색칠한 구간은 알림이 떠 있는 시간이에요. 간격만으로 계산한 그림이고 제품을 실측한 값이 아니에요.
      </p>
    </figure>
  );
}
