"use client";

import { useEffect, useId, useState } from "react";
import { bitsOf, driftDegrees, type Iq, iqAt, readingOf, STEPS } from "@/lib/nomodem";

const TICK_MS = 160;
const MAX_PPM = 10;
const FIRST_PPM = 3;
/** 판의 가운데와 반지름. 판은 200 × 200 */
const CENTER = 100;
const RADIUS = 66;
const LANE_STEP = 9.5;

const orders = Array.from({ length: STEPS + 1 }, (_, n) => n);
const xOf = ({ i }: Iq) => CENTER + i * RADIUS;
const yOf = ({ q }: Iq) => CENTER - q * RADIUS;
const signed = (value: number) => `${value < 0 ? "-" : "+"}${Math.abs(value).toFixed(2)}`;

/** 판의 네 자리. 자리마다 두 비트를 뜻한다 */
const CORNERS = [
  { bits: "00", x: 182, y: 24 },
  { bits: "10", x: 18, y: 24 },
  { bits: "11", x: 18, y: 188 },
  { bits: "01", x: 182, y: 188 },
];

/** 점이 도는 판. 바늘 끝이 지금 읽은 점이고, 점선이 I 와 Q 로 내린 그림자다 */
function Plate({ ppm, step }: { ppm: number; step: number }) {
  const now = iqAt(ppm, step);
  const read = bitsOf(now);
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`I는 ${signed(now.i)}, Q는 ${signed(now.q)}, ${read} 자리`} className="mx-auto block w-full max-w-[19rem] p-3">
      <path d="M100 8v184M8 100h184" className="ink-line" opacity="0.45" />
      <circle cx={CENTER} cy={CENTER} r={RADIUS} className="ink-line" strokeDasharray="2 5" opacity="0.6" />
      <text x="190" y="95" textAnchor="end" className="stage-text">I</text>
      <text x="106" y="18" className="stage-text">Q</text>
      {CORNERS.map(({ bits, x, y }) => (
        <text key={bits} x={x} y={y} textAnchor="middle" className="stage-text iq-corner" data-read={bits === read || undefined}>{bits}</text>
      ))}
      {orders.slice(0, step).map((n) => <circle key={n} cx={xOf(iqAt(ppm, n))} cy={yOf(iqAt(ppm, n))} r="3" className="iq-trail" />)}
      <path d={`M${xOf(now)} ${yOf(now)}V${CENTER}M${xOf(now)} ${yOf(now)}H${CENTER}`} className="mark-line" strokeDasharray="3 4" />
      <path d={`M${CENTER} ${CENTER}L${xOf(now)} ${yOf(now)}`} className="ink-line" />
      <circle cx={xOf(now)} cy={yOf(now)} r="6.5" className="mark-fill" />
    </svg>
  );
}

/** 읽은 순서대로 늘어놓은 숫자. 가운데 줄에서 위로 뻗으면 양수, 아래로 뻗으면 음수다 */
function Lane({ name, values, step }: { name: string; values: readonly number[]; step: number }) {
  return (
    <div className="grid grid-cols-[1.25rem_1fr_3.5rem] items-center gap-2">
      <span className="font-code font-semibold text-on-surface">{name}</span>
      <svg viewBox="0 0 160 40" aria-hidden className="w-full">
        <path d="M0 20h160" className="ink-line" opacity="0.45" />
        {values.map((value, n) => (
          <path key={n} d={`M${4 + n * LANE_STEP} 20v${-value * 18}`} className={n === step ? "mark-line" : "ink-line"} strokeWidth="3" opacity={n > step ? 0.15 : 1} />
        ))}
      </svg>
      <span className="text-right font-code tabular text-on-surface">{signed(values[step])}</span>
    </div>
  );
}

function Slider({ name, unit, value, ...range }: { name: string; unit: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void }) {
  const id = useId();
  const { onChange, ...limits } = range;
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between gap-3 text-[15px] text-on-surface-variant">
        {name} <span aria-hidden className="whitespace-nowrap font-code tabular text-on-surface">{value}{unit}</span>
      </label>
      <input id={id} type="range" autoComplete="off" aria-label={name} aria-valuetext={`${value}${unit}`} value={value} {...limits}
        onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full cursor-pointer accent-[var(--do-primary)]" />
    </div>
  );
}

function Verdict({ ppm }: { ppm: number }) {
  const reading = readingOf(ppm);
  if (reading === "still") return <><strong className="block text-lg text-on-surface">점이 멈췄어요</strong>두 시계가 맞으면 점은 제자리에 있고, 보낸 값 00이 그대로 읽혀요.</>;
  const title = {
    kept: "기호가 끝날 때도 그대로 00이에요",
    lucky: "한 바퀴쯤 돌아서 우연히 00으로 읽혀요",
    wrong: `보낸 값은 00인데 기호가 끝날 때는 ${bitsOf(iqAt(ppm, STEPS))}로 읽혀요`,
  }[reading];
  return (
    <>
      <strong className={`block text-lg ${reading === "kept" ? "text-on-surface" : "text-do-primary"}`}>
        {title}
      </strong>
      시계가 {ppm}ppm 빨라서, 기호 하나를 받는 동안 점이 {Math.round(driftDegrees(ppm))}도 돌아요.{reading === "lucky" && " 제자리에 온 것처럼 보여도 맞게 읽은 것이 아니에요."}
    </>
  );
}

/** 전파를 I 와 Q 두 숫자로 읽고, 시계가 어긋나면 점이 도는 모습을 만져 보는 도판 */
export function IqLab() {
  const [ppm, setPpm] = useState(FIRST_PPM);
  const [step, setStep] = useState(STEPS);
  const [isPlaying, setIsPlaying] = useState(false);
  // 끝에 닿으면 저절로 멈춘 것으로 본다
  const isRunning = isPlaying && step < STEPS;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setTimeout(() => setStep((n) => n + 1), TICK_MS);
    return () => clearTimeout(timer);
  }, [isRunning, step]);

  const togglePlay = () => {
    if (step === STEPS) setStep(0);
    setIsPlaying(!isRunning);
  };
  const scrub = (n: number) => {
    setIsPlaying(false);
    setStep(n);
  };
  const samples = orders.map((n) => iqAt(ppm, n));

  return (
    <figure className="my-8 border border-hairline" aria-label="전파를 숫자로 읽을 때 점이 도는 모습">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        기지국이 00을 보냈어요. 칩의 시계가 틀리면 어떻게 읽힐까요?
      </figcaption>
      <div className="grid sm:grid-cols-2">
        <Plate ppm={ppm} step={step} />
        <div className="flex min-w-0 flex-col justify-center gap-3 px-4 pb-4 sm:border-l sm:border-hairline sm:pt-4">
          <div data-testid="iq-now">
            <Lane name="I" values={samples.map(({ i }) => i)} step={step} />
            <Lane name="Q" values={samples.map(({ q }) => q)} step={step} />
          </div>
          <div className="needs-script">
            <Slider name="시계 오차" unit="ppm" value={ppm} min={0} max={MAX_PPM} step={0.1} onChange={setPpm} />
            <Slider name="읽는 순서" unit={`/${STEPS}`} value={step} min={0} max={STEPS} step={1} onChange={scrub} />
            <div className="mt-1 flex flex-wrap gap-2">
              <button type="button" className="stage-control motion-only" aria-label={isRunning ? "점이 도는 모습 멈춤" : "점이 도는 모습 재생"} onClick={togglePlay}>{isRunning ? "멈춤" : "재생"}</button>
              <button type="button" className="stage-control" onClick={() => setPpm(0)}>기지국에 맞추기</button>
            </div>
          </div>
        </div>
      </div>
      <p role="status" className="min-h-24 border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
        <Verdict ppm={ppm} />
      </p>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        ppm은 백만분의 일이에요. 주파수 2,140MHz에서 기호 하나(약 67마이크로초)를 16칸으로 나눠 이 페이지가 계산했어요. 실제 LTE는 이런 점 수백 개를 한꺼번에 섞어 보내요. 여기서는 하나만 떼어 단순하게 그렸고, 칩에서 잰 값이 아니에요.
      </p>
    </figure>
  );
}
