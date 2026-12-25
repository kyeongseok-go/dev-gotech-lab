"use client";

import { type CSSProperties, type KeyboardEvent, useState } from "react";
import { captures, degrees, DEPTH, describeCaptures, describePose, HALF_SCREEN, MIDDLE_FRAME_ALT, piercedPlates, piercedSpan, type Plan, PLAN_NAMES, type Plate, poseAt, RANGE, TABLE_SPOTS, tableCell } from "@/lib/middle-frame";
import { RadioChips } from "./radio-chips";

/** 그림의 자: 모형의 1이 88px 이고, 키보드판 윗면은 늘 같은 높이에 있다 */
const UNIT = 88;
const CENTER_X = 122;
const BOARD_Y = 222;
const LABEL_X = CENTER_X + (DEPTH / 2) * UNIT + 8;
/** 닫혀 붙어 있을 때도 이름이 서로 겹치지 않게 두는 간격 */
const LABEL_GAP = 19;
const PAGE_STEP = 2;
const INTERVALS = [10, 5] as const;
const PLANS = ["first", "room"] as const;

const at = (x: number, y: number, turn = ""): CSSProperties => ({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${turn}` });

function PlateName({ y, name, isPierced, warnY }: { y: number; name: Plate; isPierced: boolean; warnY: number }) {
  return (
    <g className="middle-part" style={at(LABEL_X, y)}>
      <text y="5" className="stage-text">{name}</text>
      {isPierced && <text y={warnY} className="stage-text middle-warn">뚫었어요</text>}
    </g>
  );
}

/** 옆에서 본 노트북. 위에서부터 덮개, 가운데 축으로 도는 화면, 키보드판 */
function SideView({ scroll, plan, isSettling }: { scroll: number; plan: Plan; isSettling: boolean }) {
  const pose = poseAt(scroll, plan);
  const plates = piercedPlates(pose);
  const screenY = BOARD_Y - pose.down * UNIT;
  const lidY = screenY - pose.up * UNIT;
  const plateX = CENTER_X - (DEPTH / 2) * UNIT;
  const plateWidth = DEPTH * UNIT;
  const half = HALF_SCREEN * UNIT;
  const crossing: Record<Plate, { x: number; y: number }> = {
    덮개: { x: CENTER_X - (pose.up * UNIT) / Math.tan(pose.angle), y: lidY },
    키보드판: { x: CENTER_X + (pose.down * UNIT) / Math.tan(pose.angle), y: BOARD_Y },
  };
  return (
    <svg viewBox="0 0 300 280" aria-hidden className="middle-side" data-settling={isSettling || undefined}>
      <g className="middle-part" style={at(plateX, lidY)}><rect y="-5" width={plateWidth} height="5" className="ink-soft middle-plate" /></g>
      <g className="middle-part" style={at(plateX, BOARD_Y)}>
        <rect width={plateWidth} height="10" className="ink-soft middle-plate" />
        <path d={`M8 3.5H${plateWidth - 8}`} strokeDasharray="9 4" className="ink-line" />
      </g>
      <g className="middle-part" style={at(CENTER_X, screenY, ` rotate(${degrees(pose.angle)}deg)`)}>
        <rect x={-half} y="-2" width={half * 2} height="4" className="middle-screen" />
        <circle cx={half - 4} r="5" className="middle-screen" />
      </g>
      {plates.map((plate) => (
        <g key={plate} data-testid="pierce-mark" className="middle-part" style={at(crossing[plate].x, crossing[plate].y)}>
          <circle r="11" className="frame-paper" /><circle r="11" className="mark-line" /><path d="M-5 -5L5 5M5 -5L-5 5" className="mark-line" />
        </g>
      ))}
      <PlateName y={Math.min(lidY, screenY - LABEL_GAP)} name="덮개" isPierced={plates.includes("덮개")} warnY={-13} />
      <g className="middle-part" style={at(LABEL_X, screenY)}><text y="5" className="stage-text">화면</text></g>
      <PlateName y={Math.max(BOARD_Y, screenY + LABEL_GAP)} name="키보드판" isPierced={plates.includes("키보드판")} warnY={23} />
    </svg>
  );
}

const left = (percent: number): CSSProperties => ({ left: `${percent}%` });
const between = (from: number, to: number): CSSProperties => ({ left: `${from}%`, width: `${to - from}%` });

/** 처음부터 끝까지의 스크롤 띠: 찍는 자리, 뚫는 구간, 지금 위치 */
function ShotStrip({ scroll, plan, every }: { scroll: number; plan: Plan; every: number }) {
  const span = piercedSpan(plan);
  const { spots, caught } = captures(plan, every);
  return (
    <div aria-hidden className="shot-strip">
      <span className="shot-now" style={left(scroll)} />
      <div className="shot-track">
        <span className="shot-range" style={between(RANGE.from, RANGE.to)} />
        {span && <span className="shot-pierced" style={between(span.from, span.to)} />}
        {spots.map((spot) => <span key={spot} className="shot-tick" data-caught={caught.includes(spot) || undefined} style={left(spot)} />)}
        <span className="shot-needle" style={left(scroll)} />
      </div>
      {[0, 50, 100].map((mark) => <span key={mark} className="shot-number" style={left(mark)}>{mark}%</span>)}
      {caught.map((spot) => <span key={spot} className="shot-number shot-caught" style={left(spot)}>{spot}%</span>)}
    </div>
  );
}

function SpotTable() {
  return (
    <table>
      <thead><tr><th scope="col">스크롤</th>{PLANS.map((plan) => <th key={plan} scope="col">{PLAN_NAMES[plan]}</th>)}</tr></thead>
      <tbody>{TABLE_SPOTS.map((spot) => <tr key={spot}><td>{spot}%</td>{PLANS.map((plan) => <td key={plan}>{tableCell(spot, plan)}</td>)}</tr>)}</tbody>
    </table>
  );
}

/** 양 끝은 멀쩡한데 중간에서 뚫리는 자리를 스크롤을 되돌리며 찾는다 */
export function MiddleFrame() {
  const [scroll, setScroll] = useState(RANGE.to);
  const [plan, setPlan] = useState<Plan>("first");
  const [every, setEvery] = useState<number>(INTERVALS[0]);
  // 슬라이더는 손을 바로 따라가고, 방식을 바꿀 때만 부드럽게 옮긴다
  const [isSettling, setIsSettling] = useState(false);
  const scrollTo = (value: number) => {
    setIsSettling(false);
    setScroll(Math.min(RANGE.to, Math.max(RANGE.from, value)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "PageUp" && event.key !== "PageDown") return;
    event.preventDefault();
    scrollTo(scroll + (event.key === "PageUp" ? PAGE_STEP : -PAGE_STEP));
  };
  const plates = piercedPlates(poseAt(scroll, plan));

  return (
    <figure className="my-8 border border-hairline" aria-label="옆에서 본 노트북에서 화면이 뒤집히며 다른 판을 뚫는 자리 찾기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">끝에서 처음으로 천천히 되돌려 보세요</figcaption>
      <p className="px-4 pt-3 text-[15px] leading-relaxed text-on-surface-variant">
        <strong className="text-on-surface">옆에서 본 단면이에요.</strong> 실제 시안은 3D이고, 자리와 각도만 같은 식으로 계산했어요.
      </p>
      <SideView scroll={scroll} plan={plan} isSettling={isSettling} />
      <p className="sr-only">{MIDDLE_FRAME_ALT}</p>
      <div className="needs-script px-4">
        <p aria-hidden className="flex justify-between text-[15px] text-on-surface-variant"><span>스크롤 위치</span><strong className="tabular-nums text-on-surface">{scroll}%</strong></p>
        <input
          type="range" autoComplete="off" aria-label="스크롤 위치" min={RANGE.from} max={RANGE.to} step={0.5} value={scroll}
          aria-valuetext={`스크롤 ${scroll}%, ${plates.length > 0 ? `뚫음: ${plates.join(", ")}` : "뚫은 곳 없음"}`}
          onChange={(event) => scrollTo(Number(event.target.value))} onKeyDown={onKeyDown}
          className="h-11 w-full cursor-pointer touch-pan-y accent-[var(--do-primary)]"
        />
      </div>
      <p role="status" className="min-h-20 px-4 pt-1 text-[15px] leading-[1.75] text-on-surface sm:min-h-12">{describePose(scroll, plan)}</p>
      <div className="px-4 pb-5">
        <RadioChips legend="벌리는 방식" options={PLANS.map((value) => ({ value, name: PLAN_NAMES[value] }))} picked={plan} onPick={(value) => { setIsSettling(true); setPlan(value); }} />
      </div>
      <div className="border-t border-hairline bg-surface-container-low px-4 pt-4 pb-3">
        <p className="mb-3 text-[15px] leading-relaxed text-on-surface-variant"><strong className="text-on-surface">몇 장을 찍어야 걸릴까요?</strong> 세로줄은 찍는 자리, 빗금은 뚫는 구간이에요.</p>
        <ShotStrip scroll={scroll} plan={plan} every={every} />
        <p role="status" className="min-h-[4.5rem] py-2 text-[15px] leading-[1.75] text-on-surface sm:min-h-11">{describeCaptures(plan, every)}</p>
        <RadioChips legend="찍는 간격" options={INTERVALS.map((value) => ({ value, name: `${value}%마다 (${100 / value + 1}장)` }))} picked={every} onPick={setEvery} />
      </div>
      <noscript><div className="trial-all overflow-x-auto"><SpotTable /></div></noscript>
      <details className="trial-all">
        <summary>값을 표로 보기</summary>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="자리마다 뚫은 판과 화면이 돈 각도"><SpotTable /></div>
      </details>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        처음 판은 2026년 12월 25일 오전 시안의 식이에요. &lsquo;먼저 벌리기&rsquo;는 고친 시안의 방법을 같은 시간표에 넣고 판 두께까지 더해 계산했어요. 실제로 고친 시안은 화면이 뒤집히는 스크롤 위치가 달라요.
      </p>
    </figure>
  );
}
