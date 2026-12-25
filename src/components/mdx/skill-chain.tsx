"use client";

import { useState } from "react";
import { CHAIN, type ChainPacket, chainPoint, type ChainSpot, type ChainStep } from "@/lib/skill-safety";

/** 선이 시작하고 끝나는 자리, 쪽지가 쉬는 자리, 멈췄을 때 막대가 서는 자리 */
const LINE = { start: 0.24, end: 0.76, rest: 0.5, held: 0.36, gate: 0.56 };
const LAST = CHAIN.length - 1;

/** 쪽지 안의 그림. (0,0)이 가운데다 */
const PACKETS: Record<ChainPacket, React.ReactNode> = {
  name: null,
  file: <path d="M-7 -8h9l5 5v11H-7zM2 -8v5h5" className="ink-line" />,
  summary: <path d="M-11 -3h22M-11 4h12" className="ink-line" />,
  body: <path d="M-11 -7h22M-11 -2.5h22M-11 2.5h22M-11 7h13" className="mark-line" />,
  run: <path d="M-9 -5l6 5-6 5M1 5h9" className="mark-line" />,
  secret: <><circle cx="-6" cy="0" r="4.5" className="mark-line" /><path d="M-1.5 0H11M7 0v5" className="mark-line" /></>,
};

/** 순위와 공격자 서버는 바깥, 폴더와 에이전트와 명령 창은 내 컴퓨터 안 */
function Places({ active }: { active: Set<ChainSpot> }) {
  const props = (spot: ChainSpot) => ({ className: "chain-place", "data-active": active.has(spot) || undefined });
  return (
    <>
      <g {...props("list")}>
        <text x="52" y="13" textAnchor="middle" className="stage-text">인기 순위</text>
        <rect x="22" y="20" width="60" height="44" className="ink-line frame-paper" />
        <rect x="27" y="25" width="50" height="10" className="mark-fill" />
        <path d="M28 43h48M28 54h36" className="ink-line" />
      </g>
      <g {...props("outside")}>
        <text x="308" y="13" textAnchor="middle" className="stage-text">공격자 서버</text>
        <rect x="280" y="20" width="56" height="20" className="ink-line frame-paper" />
        <rect x="280" y="44" width="56" height="20" className="ink-line frame-paper" />
        <path d="M287 30h22M287 54h22" className="ink-line" />
        <circle cx="327" cy="30" r="3" className="mark-fill" /><circle cx="327" cy="54" r="3" className="mark-fill" />
      </g>
      <g {...props("folder")}>
        <path d="M24 132h20l6 7h30v31H24z" className="ink-line frame-paper" />
        <path d="M24 146h56" className="ink-line" />
        <text x="52" y="192" textAnchor="middle" className="stage-text">스킬 폴더</text>
      </g>
      <g {...props("agent")}>
        <circle cx="180" cy="150" r="24" className="ink-line frame-paper" />
        <circle cx="180" cy="150" r="14" className="ink-line" strokeDasharray="5 6" />
        <circle cx="180" cy="150" r="5" className="mark-fill" />
        <text x="180" y="192" textAnchor="middle" className="stage-text">에이전트</text>
      </g>
      <g {...props("shell")}>
        <rect x="280" y="130" width="56" height="40" className="ink-line frame-paper" />
        <path d="M280 139h56M288 148l6 5-6 5M299 159h12" className="ink-line" />
        <text x="308" y="192" textAnchor="middle" className="stage-text">명령 창</text>
      </g>
    </>
  );
}

/** 지금 단계의 선과 쪽지. 멈추면 쪽지가 막대 앞에 선다 */
function Move({ step, isHeld }: { step: ChainStep; isHeld: boolean }) {
  const { from, to, packet } = step;
  const isPick = from === to;
  const goal = isPick ? "folder" : to;
  const start = chainPoint(from, goal, LINE.start);
  const end = chainPoint(from, goal, isHeld ? LINE.gate : LINE.end);
  const rest = chainPoint(from, goal, isHeld ? LINE.held : LINE.rest);
  const gate = chainPoint(from, goal, LINE.gate);
  const isLevel = start.y === end.y;
  return (
    <>
      {!isPick && <path d={`M${start.x} ${start.y}L${end.x} ${end.y}`} className="mark-line" markerEnd={isHeld ? undefined : "url(#chain-arrow)"} />}
      {!isPick && (
        <g className="errand-packet" style={{ transform: `translate(${rest.x}px, ${rest.y}px)`, "--from-x": `${start.x}px`, "--from-y": `${start.y}px` } as React.CSSProperties}>
          <rect x="-17" y="-12" width="34" height="24" className="ink-line frame-paper" />
          {PACKETS[packet]}
        </g>
      )}
      {isHeld && <rect x={gate.x - (isLevel ? 3 : 24)} y={gate.y - (isLevel ? 24 : 3)} width={isLevel ? 6 : 48} height={isLevel ? 48 : 6} className="chain-gate ink-fill" />}
    </>
  );
}

function Scene({ index, isStopped }: { index: number; isStopped: boolean }) {
  const step = CHAIN[index];
  const isHeld = isStopped && !step.isTooLate;
  return (
    <svg viewBox="0 0 360 204" aria-hidden className="mx-auto block w-full max-w-[38rem] p-3">
      <path d="M4 96h352" className="ink-line" strokeDasharray="4 5" />
      <text x="180" y="88" textAnchor="middle" className="stage-text">바깥</text>
      <text x="180" y="112" textAnchor="middle" className="stage-text">내 컴퓨터</text>
      <Places active={new Set(isHeld ? [step.from] : [step.from, step.to])} />
      <g key={`${index}-${isHeld}`}><Move step={step} isHeld={isHeld} /></g>
      <defs>
        <marker id="chain-arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto">
          <path d="M0 0l8 4-8 4z" className="mark-fill" />
        </marker>
      </defs>
    </svg>
  );
}

/** 스킬 하나를 깐 뒤에 이어지는 일을 한 단계씩 넘기고, 어디서 멈출 수 있는지 눌러 본다 */
export function SkillChain() {
  const [index, setIndex] = useState(0);
  const [isStopped, setIsStopped] = useState(false);
  const { title, body, left, how } = CHAIN[index];
  // 끝에 닿은 버튼도 초점을 잃지 않게 disabled 대신 여기서 막는다
  const go = (next: number) => {
    if (next < 0 || next > LAST) return;
    setIndex(next);
    setIsStopped(false);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="스킬 하나를 깔면 이어지는 일">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        순위에서 악성 스킬을 골랐다고 해 볼게요. 어디서 멈출 수 있을까요?
      </figcaption>
      <div className="errand-scene"><Scene index={index} isStopped={isStopped} /></div>
      <div className="needs-script flex items-center gap-2 border-t border-hairline px-4 py-2">
        <span className="mr-auto font-code text-sm tabular text-do-primary">{index + 1}/{CHAIN.length}</span>
        <button type="button" className="stage-control" onClick={() => go(index - 1)} aria-disabled={index === 0} aria-label="이전 단계">←</button>
        <button type="button" className="stage-control chain-stop" onClick={() => setIsStopped(!isStopped)} aria-pressed={isStopped}>여기서 멈추기</button>
        <button type="button" className="stage-control" onClick={() => go(index + 1)} aria-disabled={index === LAST} aria-label="다음 단계">→</button>
      </div>
      <div role="status" className="needs-script min-h-52 border-t border-hairline px-4 py-4 sm:min-h-40">
        <p className="text-lg font-semibold text-on-surface">{title}</p>
        <p className="mt-1 text-[15px] leading-[1.75] text-on-surface-variant">{body}</p>
        {isStopped && (
          <p className="mt-3 border-l-4 border-on-surface pl-3 text-[15px] leading-[1.75] text-on-surface-variant">
            <strong className="block text-on-surface">{left}</strong>{how}
          </p>
        )}
      </div>
      <noscript>
        <ol className="list-decimal border-t border-hairline py-4 pr-4 pl-10 text-[15px] leading-[1.75] text-on-surface-variant">
          {CHAIN.map((step) => <li key={step.title}><strong>{step.title}</strong> {step.body} 여기서 멈추면: {step.left}. {step.how}</li>)}
        </ol>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        JFrog와 Vercel의 설명, Claude Code 문서를 제가 여섯 단계로 이어 그렸어요. 악성 스킬을 받거나 돌려 보지는 않았어요. 다른 에이전트는 묻는 방식이 다를 수 있어요.
      </p>
    </figure>
  );
}
