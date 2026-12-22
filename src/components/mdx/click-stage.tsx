"use client";

import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";

/** 아래 흐름도의 단계와 같은 순서. 장면만 보고도 따라올 수 있게 짧게 적는다 */
const CAPTIONS = [
  "내가 부탁해요",
  "화면을 찍어요",
  "사진을 손질해요",
  "사진을 모델에 보내요",
  "누를 곳을 제안받아요",
  "앱이 위험한지 따져요",
  "위험하면 물어봐요",
  "앱이 클릭해요",
  "바뀐 화면을 다시 봐요",
];
const LAST = CAPTIONS.length - 1;
const STEP_MS = 2200;

const stepsIn = (root: HTMLElement | null) => [...(root?.querySelectorAll("details") ?? [])];

function openStep(root: HTMLElement | null, index: number) {
  const target = stepsIn(root)[index];
  if (target) target.open = true;
}

/**
 * 흐름도(FlowSteps)를 감싸 지금 펼친 단계를 그림으로 보여 준다.
 * 펼친 details 가 유일한 상태다. 재생과 이전·다음 버튼도 details 를 여닫을 뿐이다.
 */
export function ClickStage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // toggle 은 위로 퍼지지 않으므로 내려오는 길(capture)에서 듣는다
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const sync = () => {
      const index = stepsIn(el).findIndex((d) => d.open);
      if (index >= 0) setStep(index);
    };
    el.addEventListener("toggle", sync, true);
    // 스크립트가 준비되기 전에 펼친 단계도 따라간다
    queueMicrotask(sync);
    return () => el.removeEventListener("toggle", sync, true);
  }, []);

  // 끝에 닿은 버튼도 초점을 잃지 않게 disabled 대신 여기서 막는다
  const go = (index: number) => {
    if (index < 0 || index > LAST) return;
    setIsPlaying(false);
    openStep(root.current, index);
  };

  const togglePlay = () => {
    if (!isPlaying && step === LAST) openStep(root.current, 0);
    setIsPlaying(!isPlaying);
  };

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => {
      if (step === LAST) setIsPlaying(false);
      else openStep(root.current, step + 1);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, step]);

  // 읽으려고 단계를 직접 누르면 재생을 멈춘다
  const onClickCapture = (event: MouseEvent) => {
    if ((event.target as Element).closest("summary")) setIsPlaying(false);
  };

  return (
    <div ref={root} onClickCapture={onClickCapture} className="click-stage my-8">
      <div className="click-stage-top" role="group" aria-label="클릭 한 번을 그림으로 보기">
        <svg viewBox="0 0 360 176" aria-hidden className="mx-auto block w-full max-w-[34rem]" data-step={step} data-playing={isPlaying || undefined}>
          {/* 내 화면 */}
          <rect x="8" y="10" width="196" height="132" className="ink-line" />
          <path d="M84 166h44M106 142v24" className="ink-line" />
          <rect x="22" y="24" width="168" height="104" className="ink-soft" />
          <path d="M22 37h168" className="ink-line" />
          <g className="when-mail">
            <path d="M34 48h96M34 57h120" className="ink-line" />
            <rect x="34" y="67" width="84" height="19" className="ink-line" />
            <text x="41" y="81" className="stage-text">비번 1234</text>
          </g>
          <g className="when-reply">
            <rect x="34" y="46" width="144" height="50" className="mark-line" />
            <path d="M42 57h70M42 67h52" className="ink-line" />
            <path d="M98 63v8" className="mark-line" />
          </g>
          <rect x="34" y="102" width="46" height="18" className="mark-fill stage-button" />
          <text x="57" y="115" textAnchor="middle" className="stage-text stage-on-mark">답장</text>

          {/* 부탁 말풍선 */}
          <g className="stage-ask">
            <path d="M222 60h120v34h-94l-12 12v-12h-14z" className="ink-line frame-paper" />
            <text x="282" y="81.5" textAnchor="middle" className="stage-text">답장해 줘</text>
          </g>
          {/* 찍는 순간의 모서리 표시 */}
          <path d="M2 24V4h20M190 4h20v20M210 128v20h-20M22 148H2v-20" className="mark-line stage-shutter" />

          {/* 모델 */}
          <g className="stage-model">
            <circle cx="312" cy="40" r="27" className="ink-line frame-paper" />
            <circle cx="312" cy="40" r="17" className="ink-line stage-orbit" />
            <circle cx="312" cy="40" r="6" className="mark-fill" />
            <text x="312" y="84" textAnchor="middle" className="stage-text">AI 모델</text>
          </g>

          {/* 줄인 사진. 비밀번호 칸은 검게 가려져 있다 */}
          <g className="stage-photo">
            <rect x="222" y="98" width="68" height="48" className="ink-line frame-paper" />
            <path d="M229 108h34M229 114h44" className="ink-line" />
            <rect x="229" y="120" width="36" height="7" className="ink-fill" />
            <rect x="229" y="132" width="18" height="8" className="mark-fill" />
          </g>

          {/* 모델의 제안 */}
          <g className="stage-aim">
            <path d="M286 52 88 104" className="mark-line" strokeDasharray="4 4" />
            <circle cx="57" cy="111" r="17" className="mark-line" />
            <path d="M57 88v12M57 122v12M34 111h12M68 111h12" className="mark-line" />
          </g>

          {/* 위험 검사 */}
          <g className="stage-check">
            <path d="M282 92l34 12v22c0 18-14 30-34 38-20-8-34-20-34-38v-22z" className="ink-line frame-paper" />
            <path d="M266 128l11 11 21-24" className="mark-line" strokeWidth="3" />
          </g>

          {/* 승인 창 */}
          <g className="stage-ok">
            <rect x="216" y="94" width="136" height="70" className="ink-line frame-paper" />
            <text x="284" y="115" textAnchor="middle" className="stage-text">메일을 보낼까요?</text>
            <rect x="226" y="130" width="54" height="22" className="mark-fill" />
            <text x="253" y="145.5" textAnchor="middle" className="stage-text stage-on-mark">허락</text>
            <rect x="288" y="130" width="54" height="22" className="ink-line" />
            <text x="315" y="145.5" textAnchor="middle" className="stage-text">거절</text>
          </g>

          {/* 마우스 포인터 */}
          <circle cx="57" cy="111" r="12" className="mark-line stage-ripple" />
          <path d="M0 0v19l5-4.4 3.5 7.4 3.4-1.6-3.6-7.3H15z" className="ink-fill stage-cursor" />
        </svg>
        <div className="flex items-center gap-2 border-t border-hairline px-4 py-2">
          <p aria-live="polite" className="mr-auto text-[15px] font-semibold text-on-surface">
            <span className="mr-2 font-code text-xs tabular text-do-primary">{step + 1}/{CAPTIONS.length}</span>
            {CAPTIONS[step]}
          </p>
          <button type="button" className="stage-control" onClick={() => go(step - 1)} aria-disabled={step === 0} aria-label="이전 단계">←</button>
          <button type="button" className="stage-control px-3" onClick={togglePlay}>{isPlaying ? "멈춤" : "재생"}</button>
          <button type="button" className="stage-control" onClick={() => go(step + 1)} aria-disabled={step === LAST} aria-label="다음 단계">→</button>
        </div>
      </div>
      {children}
    </div>
  );
}
