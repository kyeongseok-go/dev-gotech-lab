"use client";

import { useEffect, useState } from "react";
import { type Errand, ERRANDS, isSameLink, linksOf, type Packet, type Place, pointOn } from "@/lib/pickle";

const LOGO = { width: 210, height: 77 };
const STEP_MS = 4200;
/** 쪽지가 멈추는 자리. 선의 가운데를 조금 지난 곳이라 양쪽 그림을 가리지 않는다 */
const REST = 0.54;

/** 쪽지 안의 그림. (0,0)이 가운데다 */
const PACKETS: Record<Packet, React.ReactNode> = {
  ask: <path d="M-11 -4h22M-11 3h14" className="ink-line" />,
  card: <><path d="M-11 -5h22" className="ink-line" /><rect x="-12" y="1" width="11" height="6" className="mark-fill" /><rect x="1.5" y="1" width="11" height="6" className="ink-line" /></>,
  order: <><rect x="-11" y="-5" width="7" height="10" className="mark-fill" /><path d="M0 -4h11M0 3h8" className="ink-line" /></>,
  secret: <><rect x="-12" y="-6" width="24" height="5" className="ink-fill" /><rect x="-12" y="2" width="15" height="5" className="ink-fill" /></>,
  voice: <path d="M-10 -2v4M-5 -6v12M0 -3v6M5 -7v14M10 -2v4" className="mark-line" />,
  note: <path d="M-11 -6h22M-11 0h22M-11 6h13" className="ink-line" />,
  result: <path d="M-8 0l6 6 11-12" className="mark-line" />,
};

const pathOf = (from: Place, to: Place, start: number, end: number) => {
  const [a, b] = [pointOn(from, to, start), pointOn(from, to, end)];
  return `M${a.x} ${a.y}L${b.x} ${b.y}`;
};

/** 휴대폰, 모델, 금고와 세 가지 일터. 지금 쓰는 곳만 진하게 보인다 */
function Places({ onRoute, active }: { onRoute: Set<Place>; active: Set<Place> }) {
  const props = (place: Place) => ({ className: "errand-place", "data-route": onRoute.has(place) || undefined, "data-active": active.has(place) || undefined });
  return (
    <>
      <g {...props("phone")}>
        <rect x="18" y="70" width="36" height="66" className="ink-line frame-paper" />
        <path d="M31 77h10M31 129h10" className="ink-line" />
        <rect x="24" y="84" width="24" height="38" className="ink-soft" />
        <text x="36" y="153" textAnchor="middle" className="stage-text">내 휴대폰</text>
      </g>
      <g {...props("model")}>
        <circle cx="146" cy="70" r="23" className="ink-line frame-paper" />
        <circle cx="146" cy="70" r="14" className="ink-line" strokeDasharray="5 6" />
        <circle cx="146" cy="70" r="5" className="mark-fill" />
        <text x="146" y="39" textAnchor="middle" className="stage-text">AI 모델</text>
      </g>
      <g {...props("vault")}>
        <rect x="122" y="152" width="48" height="40" className="ink-line frame-paper" />
        <circle cx="146" cy="172" r="10" className="ink-line" />
        <path d="M146 162v7M146 175v7M136 172h7M149 172h7" className="ink-line" />
        <path d="M128 192v5M164 192v5" className="ink-line" />
        <text x="146" y="211" textAnchor="middle" className="stage-text">금고</text>
      </g>
      <g {...props("browser")}>
        <rect x="270" y="18" width="68" height="42" className="ink-line frame-paper" />
        <path d="M270 28h68M276 23h2M282 23h2M280 37h32M280 44h22" className="ink-line" />
        <rect x="318" y="47" width="14" height="7" className="mark-fill" />
        <text x="304" y="75" textAnchor="middle" className="stage-text">원격 브라우저</text>
      </g>
      <g {...props("call")}>
        <rect x="270" y="84" width="68" height="42" className="ink-line frame-paper" />
        <path d="M285 97c0 11 8 19 19 19l3-6-7-4-3 3c-3-1.5-5-3.5-6-6l3-3-4-7z" className="ink-line" />
        <path d="M314 98q5 7 0 14M321 94q8 11 0 22" className="mark-line" />
        <text x="304" y="141" textAnchor="middle" className="stage-text">회사 전화번호</text>
      </g>
      <g {...props("app")}>
        <rect x="270" y="150" width="68" height="42" className="ink-line frame-paper" />
        <rect x="286" y="159" width="36" height="24" className="ink-line" />
        <path d="M286 159l18 14 18-14" className="mark-line" />
        <text x="304" y="207" textAnchor="middle" className="stage-text">연결한 앱</text>
      </g>
    </>
  );
}

function Scene({ errand, step }: { errand: Errand; step: number }) {
  const { from, to, packet } = errand.steps[step];
  const start = pointOn(from, to, 0.2);
  const rest = pointOn(from, to, REST);
  const onRoute = new Set(errand.steps.flatMap((s) => [s.from, s.to]));
  return (
    <svg viewBox="0 0 360 216" aria-hidden className="mx-auto block w-full max-w-[38rem] p-3">
      <path d="M88 4v208" className="mark-line" strokeDasharray="4 5" />
      <text x="96" y="14" className="stage-text">휴대폰 밖</text>
      {linksOf(errand).filter((link) => !isSameLink(link, [from, to])).map(([a, b]) => (
        <path key={`${a}-${b}`} d={pathOf(a, b, 0.24, 0.7)} className="ink-line errand-link" />
      ))}
      <Places onRoute={onRoute} active={new Set([from, to])} />
      <g key={`${errand.name}-${step}`}>
        <path d={pathOf(from, to, 0.24, 0.76)} className="mark-line" markerEnd="url(#errand-arrow)" />
        <g
          className="errand-packet"
          style={{ transform: `translate(${rest.x}px, ${rest.y}px)`, "--from-x": `${start.x}px`, "--from-y": `${start.y}px` } as React.CSSProperties}
        >
          <rect x="-17" y="-12" width="34" height="24" className="ink-line frame-paper" />
          {PACKETS[packet]}
        </g>
      </g>
      {step === 0 && (
        <g>
          <path d="M3 18h80v38H46l-9 11v-11H3z" className="ink-line frame-paper" />
          {errand.ask.map((line, i) => (
            <text key={line} x="43" y={33.5 + i * 16} textAnchor="middle" className="stage-text">{line}</text>
          ))}
        </g>
      )}
      <defs>
        <marker id="errand-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto">
          <path d="M0 0l8 4-8 4z" className="mark-fill" />
        </marker>
      </defs>
    </svg>
  );
}

function Header() {
  return (
    <figcaption className="flex flex-wrap items-center gap-x-6 border-b border-hairline px-4 py-1">
      {/* 공식 프레스 킷의 원본. 밝은 배경용과 어두운 배경용 중 하나만 보인다 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/blog/pickle/pickle-logo.svg" alt="Pickle 로고" {...LOGO} className="-ml-2 dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/blog/pickle/pickle-logo-white.svg" alt="Pickle 로고" {...LOGO} className="-ml-2 hidden dark:block" />
      <span className="pb-3 text-sm font-semibold text-on-surface sm:pb-0">부탁을 하나 골라 보세요. 어디로 흘러갈까요?</span>
    </figcaption>
  );
}

/** 부탁 하나를 고르면 휴대폰에서 나와 웹, 전화, 연결 앱으로 흘러가는 길을 단계별로 보여 준다 */
export function PickleStage() {
  const [picked, setPicked] = useState(0);
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const errand = ERRANDS[picked];
  const last = errand.steps.length - 1;
  const { title, body } = errand.steps[step];
  // 끝에 닿으면 저절로 멈춘 것으로 본다
  const isRunning = isPlaying && step < last;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [isRunning, step, picked]);

  const pick = (index: number) => {
    // 끝까지 본 뒤 다른 부탁을 골랐을 때 저절로 재생되지 않게 한다
    setIsPlaying(false);
    setPicked(index);
    setStep(0);
  };
  // 끝에 닿은 버튼도 초점을 잃지 않게 disabled 대신 여기서 막는다
  const go = (index: number) => {
    setIsPlaying(false);
    setStep(Math.min(last, Math.max(0, index)));
  };
  const togglePlay = () => {
    if (step === last) setStep(0);
    setIsPlaying(!isRunning);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="피클에게 맡긴 일이 흘러가는 길">
      <Header />
      <fieldset className="flex flex-wrap gap-2 px-4 py-3">
        <legend className="sr-only">맡길 일 고르기</legend>
        {ERRANDS.map(({ name }, i) => (
          <label key={name} className="pick-chip">
            <input type="radio" autoComplete="off" name="pickle-errand" className="sr-only" checked={picked === i} onChange={() => pick(i)} />
            {name}
          </label>
        ))}
      </fieldset>
      <div className="errand-scene border-t border-hairline">
        <Scene errand={errand} step={step} />
      </div>
      <div className="flex items-center gap-2 border-t border-hairline px-4 py-2">
        <span className="mr-auto font-code text-sm tabular text-do-primary">{step + 1}/{last + 1}</span>
        <button type="button" className="stage-control" onClick={() => go(step - 1)} aria-disabled={step === 0} aria-label="이전 단계">←</button>
        <button type="button" className="stage-control px-3" onClick={togglePlay}>{isRunning ? "멈춤" : "재생"}</button>
        <button type="button" className="stage-control" onClick={() => go(step + 1)} aria-disabled={step === last} aria-label="다음 단계">→</button>
      </div>
      <div aria-live="polite" className="min-h-36 border-t border-hairline px-4 py-4 sm:min-h-28">
        <p className="text-lg font-semibold text-on-surface">{title}</p>
        <p className="mt-1 text-[15px] leading-[1.75] text-on-surface-variant">{body}</p>
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        피클의 공식 설명을 제가 이어서 그린 그림이에요. 실제 앱 화면이 아니고, 직접 돌려 본 결과도 아니에요. 로고는 Pickle, Inc.의 것이고 이 글은 제휴나 협찬과 무관해요.
      </p>
    </figure>
  );
}
