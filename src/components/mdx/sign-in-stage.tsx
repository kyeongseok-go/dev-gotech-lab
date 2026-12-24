"use client";

import { useEffect, useState } from "react";
import { FIRST_TRANSMIT, heldAt, readingMs, SIGN_IN, type Way } from "@/lib/nomodem";

const LAST = SIGN_IN.length - 1;
/** 신분 확인은 기지국 뒤의 통신망이 한다 */
const NETWORK_STEP = 5;
const TOWER_X = 128;
const CHIP_X = 268;

/** 쪽지 하나. 가는 쪽에서 나와 가운데에서 멈춘다 */
function Note({ to, y }: { to: "chip" | "tower"; y: number }) {
  const isDown = to === "chip";
  return (
    <g>
      <path d={isDown ? `M${TOWER_X + 26} ${y}H${CHIP_X - 10}` : `M${CHIP_X - 10} ${y}H${TOWER_X + 26}`} className={isDown ? "ink-line" : "mark-line"} strokeDasharray="3 5" />
      <path d={isDown ? `M${CHIP_X - 18} ${y - 6}l8 6-8 6` : `M${TOWER_X + 34} ${y - 6}l-8 6 8 6`} className={isDown ? "ink-line" : "mark-line"} />
      <g className="sign-in-note" style={{ "--from-x": isDown ? "-40px" : "40px" } as React.CSSProperties}>
        <rect x="184" y={y - 11} width="32" height="22" className={`${isDown ? "ink-line" : "mark-line"} frame-paper`} />
        <path d={`M190 ${y - 3}h20M190 ${y + 4}h12`} className={isDown ? "ink-line" : "mark-line"} />
      </g>
    </g>
  );
}

function Scene({ step, way }: { step: number; way: Way }) {
  return (
    <svg viewBox="0 0 360 150" aria-hidden className="mx-auto block w-full max-w-[36rem] p-3">
      <g className="sign-in-place" data-active={step === NETWORK_STEP || undefined}>
        <rect x="10" y="46" width="52" height="58" className="ink-line frame-paper" />
        <path d="M18 60h36M18 75h36M18 90h36" className="ink-line" />
        <text x="36" y="136" textAnchor="middle" className="stage-text">통신망</text>
        <path d="M66 75h36" className="ink-line" strokeDasharray="3 5" />
      </g>
      <path d={`M${TOWER_X} 30L108 118M${TOWER_X} 30l20 88M121 62h14M115 88h26M121 62l20 26M135 62l-20 26`} className="ink-line" />
      <circle cx={TOWER_X} cy="26" r="5" className="ink-fill" />
      <text x={TOWER_X} y="136" textAnchor="middle" className="stage-text">기지국</text>
      <path d="M284 54V22M276 22h16" className="ink-line" />
      <rect x={CHIP_X} y="54" width="60" height="60" className="ink-line frame-paper" />
      <rect x="284" y="70" width="28" height="28" className={way === "none" ? "ink-soft" : "mark-fill"} />
      <path d="M276 54v-6M298 54v-6M320 54v-6M276 114v6M298 114v6M320 114v6M328 66h6M328 84h6M328 102h6" className="ink-line" />
      <text x="298" y="136" textAnchor="middle" className="stage-text">칩</text>
      <g key={step}>
        {(way === "down" || way === "both") && <Note to="chip" y={52} />}
        {(way === "up" || way === "both") && <Note to="tower" y={way === "both" ? 92 : 72} />}
        {way === "none" && <path d="M158 72h28M214 72h28M190 62l20 20M210 62l-20 20" className="mark-line" />}
      </g>
    </svg>
  );
}

/** 자바스크립트가 꺼져 있을 때 보이는 여덟 단계 전체 */
function AllSteps() {
  return (
    <ol className="border-t border-hairline">
      {SIGN_IN.map(({ title, body }, i) => (
        <li key={title} className="border-b border-hairline px-4 py-3 text-[15px] leading-relaxed text-on-surface-variant last:border-b-0">
          <strong className="block text-on-surface">{i + 1}. {title}{i === FIRST_TRANSMIT && " (여기부터 송신이 필요한 구간)"}</strong>
          {body}
        </li>
      ))}
    </ol>
  );
}

/** 기지국을 찾는 것부터 다시 접속하는 것까지 한 단계씩 넘겨 보는 무대 */
export function SignInStage() {
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const { title, body, way } = SIGN_IN[step];
  const held = heldAt(step);
  // 끝에 닿으면 저절로 멈춘 것으로 본다
  const isRunning = isPlaying && step < LAST;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setTimeout(() => setStep((s) => s + 1), readingMs(SIGN_IN[step]));
    return () => clearTimeout(timer);
  }, [isRunning, step]);

  // 끝에 닿은 버튼도 초점을 잃지 않게 disabled 대신 여기서 막는다
  const go = (index: number) => {
    setIsPlaying(false);
    setStep(Math.min(LAST, Math.max(0, index)));
  };
  const togglePlay = () => {
    if (step === LAST) setStep(0);
    setIsPlaying(!isRunning);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="4G에 접속하는 여덟 단계">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        한 단계씩 넘겨 보세요. 칩이 무엇을 하나씩 얻어 가나요?
      </figcaption>
      <Scene step={step} way={way} />
      <div className="needs-script">
        <ol aria-hidden className="sign-in-rail">
          {SIGN_IN.map((s, i) => <li key={s.title} data-done={i <= step || undefined} data-send={i >= FIRST_TRANSMIT || undefined} />)}
        </ol>
        <div className="flex items-center gap-2 border-b border-hairline px-4 py-2">
          <span className="mr-auto font-code text-sm tabular text-do-primary">{step + 1}/{SIGN_IN.length}</span>
          <button type="button" className="stage-control" onClick={() => go(step - 1)} aria-disabled={step === 0} aria-label="이전 단계">←</button>
          <button type="button" className="stage-control motion-only" aria-label={isRunning ? "접속 단계 멈춤" : "접속 단계 재생"} onClick={togglePlay}>{isRunning ? "멈춤" : "재생"}</button>
          <button type="button" className="stage-control" onClick={() => go(step + 1)} aria-disabled={step === LAST} aria-label="다음 단계">→</button>
        </div>
        <div aria-live="polite" aria-atomic="true" data-testid="sign-in-now">
          <div className="min-h-40 px-4 py-4 sm:min-h-32">
            <p className="flex flex-wrap items-baseline gap-x-3 text-lg font-semibold text-on-surface">
              {title}
              <span className={`text-sm ${step < FIRST_TRANSMIT ? "text-on-surface-muted" : "text-do-primary"}`}>
                {step < FIRST_TRANSMIT ? "듣기만 해요" : "송신이 필요한 구간, 허가가 있어야 해요"}
              </span>
            </p>
            <p className="mt-1 text-[15px] leading-[1.75] text-on-surface-variant">{body}</p>
          </div>
          <div className="min-h-24 border-t border-hairline px-4 py-3 text-sm sm:min-h-16">
            <span className="mr-3 font-semibold text-on-surface">손에 쥔 것</span>
            {held.length === 0
              ? <span className="text-on-surface-muted">연결이 끝나서 처음부터 다시 얻어야 해요</span>
              : held.map((name) => <span key={name} className="sign-in-held">{name} </span>)}
          </div>
        </div>
      </div>
      <noscript><AllSteps /></noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        저장소의 설명 문서에 나온 여덟 단계를 제가 풀어 쓰고 새로 그렸어요. 받기 전용 스캐너는 2단계에 해당하는 일까지만 해요. 3단계부터는 전파가 새지 않게 막은 곳에서, 써도 되는 시험 기지국에 케이블로 잇고, 그 주파수의 송신 허가까지 받아야 해요.
      </p>
    </figure>
  );
}
