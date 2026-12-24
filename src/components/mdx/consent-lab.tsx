"use client";

import { useId, useState } from "react";
import { consentOf } from "@/lib/pickle";

/** 도움말이 든 예: 25,000원에 동의했는데 31,000원이 된 주문 */
const AGREED = 25_000;
/** 도움말은 금액이 늘어난 경우만 설명한다. 줄어든 경우는 추측이라 다루지 않는다 */
const RANGE = { min: AGREED, max: 40_000, step: 1_000 };
const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;

/** 결제 직전에 금액이나 상품이 바뀌면 다시 묻는지 만져 보는 도구 */
export function ConsentLab() {
  const [now, setNow] = useState(31_000);
  const [isChanged, setIsChanged] = useState(false);
  const id = useId();
  const { asks, extra } = consentOf(AGREED, now, isChanged);
  const reason = extra > 0
    ? `늘어난 ${won(extra)}${isChanged ? "과 달라진 상품이나 시간" : ""}을 알려 주고 진행할지 물어요.`
    : isChanged
      ? "금액이 그대로여도 무엇이 달라졌는지 알려 주고 다시 확인해요."
      : "이미 동의한 범위 안이라 그대로 결제해요.";

  return (
    <figure className="my-8 border border-hairline" aria-label="결제 금액이 바뀌면 다시 묻는지 확인하기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        {won(AGREED)}에 주문하라고 했어요. 결제 화면의 금액을 바꿔 보세요
      </figcaption>
      <div className="grid gap-4 px-4 py-4">
        <div>
          <label htmlFor={id} className="flex justify-between gap-4 text-[15px] text-on-surface-variant">
            결제 화면에 뜬 금액 <strong className="tabular text-on-surface">{won(now)}</strong>
          </label>
          <input
            id={id} type="range" autoComplete="off" {...RANGE} value={now} aria-valuetext={won(now)}
            onChange={(e) => setNow(Number(e.target.value))}
            className="h-11 w-full cursor-pointer accent-[var(--do-primary)]"
          />
          <div aria-hidden className="consent-bar">
            <span className="consent-now" data-over={extra > 0 || undefined} style={{ transform: `scaleX(${now / RANGE.max})` }} />
            <span className="consent-agreed" style={{ transform: `scaleX(${Math.min(now, AGREED) / RANGE.max})` }} />
            <span className="consent-line" style={{ left: `${(AGREED / RANGE.max) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-on-surface-muted">세로선이 내가 동의한 {won(AGREED)}이에요.</p>
        </div>
        <label className="pick-chip justify-self-start">
          <input type="checkbox" autoComplete="off" className="sr-only" checked={isChanged} onChange={(e) => setIsChanged(e.target.checked)} />
          상품이나 시간이 바뀜
        </label>
      </div>
      <p aria-live="polite" className="border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
        <strong className={`block text-lg ${asks ? "text-do-primary" : "text-on-surface"}`}>{asks ? "다시 물어요" : "다시 묻지 않아요"}</strong>
        {reason}
      </p>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        피클 도움말에 적힌 규칙을 옮긴 그림이에요. 실제 앱이 늘 이대로 움직이는지는 시험하지 않았어요.
      </p>
    </figure>
  );
}
