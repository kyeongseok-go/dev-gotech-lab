"use client";

import { useId, useState } from "react";
import { type Change, CHANGES, type Depth, DEPTH_WORDS, FIRST_CHANGE, GATES_SOURCE, SEAT_NAMES, SEAT_WORDS, type SeatState } from "@/lib/review-gates";

const DEPTHS = [1, 2, 3] as const;

const ExampleTag = () => <span className="review-example">예시</span>;

/** 바뀐 줄. 검토 화면처럼 뺀 줄과 더한 줄을 위아래로 둔다 */
function Diff({ file, removed, added }: Change) {
  return (
    <div className="review-diff">
      <p className="review-file"><span>{file}</span><ExampleTag /></p>
      <p className="review-line" data-kind="removed"><span className="sr-only">뺀 줄: </span><span aria-hidden>−</span><code>{removed}</code></p>
      <p className="review-line" data-kind="added"><span className="sr-only">더한 줄: </span><span aria-hidden>+</span><code>{added}</code></p>
    </div>
  );
}

function DepthMeter({ depth }: { depth: Depth }) {
  return (
    <>
      깊이: {DEPTH_WORDS[depth]}
      <span aria-hidden className="review-depth">{DEPTHS.map((n) => <span key={n} data-on={n <= depth || undefined} />)}</span>
      <ExampleTag />
    </>
  );
}

function Checks({ depth }: { depth: Depth }) {
  const checks = [
    { name: "자동 테스트", rule: "실패하면 멈춰요" },
    { name: "AI 코드 검토", rule: <DepthMeter depth={depth} /> },
    { name: "보안 검토", rule: "지적이 남으면 멈춰요" },
  ];
  return (
    <ol className="review-checks">
      {checks.map(({ name, rule }) => (
        <li key={name}>
          <span aria-hidden className="review-tick" />
          <span className="min-w-0">
            <strong className="block text-on-surface">{name}</strong>
            <span className="review-rule">{rule}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** 사람 자리. 점선 자리는 늘 두 개이고, 필요한 만큼만 사람이 앉는다 */
function Seat({ name, state }: { name: string; state: SeatState }) {
  return (
    <li className="review-seat" data-seat={state}>
      <svg aria-hidden viewBox="0 0 48 48" className="review-person">
        <rect x="1.5" y="1.5" width="45" height="45" className="review-frame" />
        <g className="review-body"><circle cx="24" cy="17.5" r="7.5" /><path d="M9 41c0-9 6.5-13.5 15-13.5S39 32 39 41z" /></g>
        <text x="24" y="32" textAnchor="middle" className="review-unknown">?</text>
      </svg>
      <span className="min-w-0">
        <strong className="block text-on-surface">{name}</strong>
        <span className="text-sm">{SEAT_WORDS[state]}</span>
      </span>
    </li>
  );
}

/** 무엇을 바꿨는지 고르면 검토 화면의 검사와 사람 자리가 어떻게 달라지는지 보여 준다 */
export function ReviewGates() {
  const group = useId();
  const [picked, setPicked] = useState(FIRST_CHANGE);
  const change = CHANGES[picked];

  return (
    <figure className="my-8 border border-hairline" aria-label="변경에 따라 달라지는 검토 화면">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">무엇을 바꿨나요? 골라 보세요</figcaption>
      <fieldset className="needs-script grid grid-cols-2 gap-2 px-4 pt-4 sm:flex sm:flex-wrap">
        <legend className="sr-only">바꾼 것 고르기</legend>
        {CHANGES.map(({ pick }, i) => (
          <label key={pick} className="pick-chip">
            <input type="radio" autoComplete="off" name={group} className="sr-only" checked={picked === i} onChange={() => setPicked(i)} />
            {pick}
          </label>
        ))}
      </fieldset>
      <div className="review-screen">
        <p className="review-head">
          <strong>{change.pick}</strong>
          <span className="review-risk">{change.risk}</span>
          {change.isExample && <ExampleTag />}
        </p>
        <Diff {...change} />
        <div className="review-gate">
          <Checks depth={change.depth} />
          <div className="review-people">
            <p className="review-count">사람 {change.count}{change.isExample && <ExampleTag />}</p>
            <ul>{SEAT_NAMES.map((name, i) => <Seat key={name} name={name} state={change.seats[i]} />)}</ul>
            <p className="mt-3 text-sm">AI의 승인은 사람 수에 넣지 않아요</p>
          </div>
        </div>
        <p className="review-merge">합치기 직전에 검사를 한 번 더 돌려요</p>
      </div>
      <div role="status" className="review-result">
        <p className="text-lg font-bold text-on-surface">{change.title}</p>
        <p>{change.body}</p>
      </div>
      <noscript>
        <ul className="grid gap-2 border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
          {CHANGES.map(({ pick, summary }) => <li key={pick}><strong className="text-on-surface">{pick}</strong>: {summary}</li>)}
        </ul>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{GATES_SOURCE}</p>
    </figure>
  );
}
