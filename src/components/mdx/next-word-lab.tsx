"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ALL_SENTENCES, explainStep, isFinished, LAB_NOTE, optionsAt, type Path, rollIndex, rollToEnd, SCALE, sentenceAt, START, type StepKind, wordsAt } from "@/lib/next-word";

/** 나란히 보여 주는 문장 수. 넘으면 오래된 것부터 뺀다 */
const MADE_LIMIT = 5;
const COUNT_WORDS = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];

interface LabState {
  path: Path;
  kind: StepKind;
  /** 이 번호부터의 낱말이 방금 붙은 것이다 */
  fresh: number;
  /** 낱말이 붙을 때마다 올려, 같은 자리의 카드도 다시 붙는 것처럼 보이게 한다 */
  run: number;
  made: readonly string[];
}

const FIRST: LabState = { path: [], kind: "start", fresh: 0, run: 0, made: [] };

/** 낱말을 붙인 다음 상태. 문장이 끝났으면 만든 문장에 더한다 */
function advance(state: LabState, path: Path, kind: StepKind, fresh: number): LabState {
  const made = isFinished(path) ? [...state.made, sentenceAt(path)].slice(-MADE_LIMIT) : state.made;
  return { path, kind, fresh, run: state.run + 1, made };
}

function Dice() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className="nw-dice">
      <rect x="2" y="2" width="16" height="16" rx="3" />
      <circle cx="6.5" cy="6.5" r="1.4" /><circle cx="13.5" cy="6.5" r="1.4" /><circle cx="10" cy="10" r="1.4" /><circle cx="6.5" cy="13.5" r="1.4" /><circle cx="13.5" cy="13.5" r="1.4" />
    </svg>
  );
}

/** 문장 뒤에 올 낱말을 직접 고르거나 주사위로 뽑아 한 낱말씩 이어 붙인다 */
export function NextWordLab() {
  const [state, setState] = useState<LabState>(FIRST);
  const optionsRef = useRef<HTMLDivElement>(null);
  const rerollRef = useRef<HTMLButtonElement>(null);
  const { path, kind, fresh, run, made } = state;
  const options = optionsAt(path);
  const isDone = isFinished(path);

  // 손으로 고르면 누른 단추가 사라지므로 다음 후보(끝났으면 다시 뽑기)로 초점을 옮긴다
  useEffect(() => {
    if (kind === "pick") (optionsRef.current?.querySelector("button") ?? rerollRef.current)?.focus();
  }, [kind, run]);

  // 주사위는 누른 순간에 한 번만 굴린다. 상태를 고치는 함수 안에서 굴리면 두 번 불릴 때 값이 달라진다
  const pick = (index: number) => setState(advance(state, [...path, index], "pick", path.length));
  const rollOnce = () => setState(advance(state, [...path, rollIndex(options, Math.random())], "roll", path.length));
  const reroll = () => setState(advance(state, rollToEnd([], Math.random), "reroll", 0));
  const reset = () => setState({ ...FIRST, made, run: run + 1 });
  return (
    <figure className="my-8 border border-hairline" aria-label="다음 낱말을 골라 문장 이어 쓰기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">문장 뒤에 올 낱말을 하나씩 골라 이어 붙여 보세요</figcaption>
      <p className="nw-strip">
        <span className="nw-card">{START}</span>
        {wordsAt(path).map((word, i) => (
          <span key={`${run}-${i}`} className="nw-card" data-added data-fresh={i >= fresh || undefined} style={{ "--i": Math.max(0, i - fresh) } as CSSProperties}>{word}</span>
        ))}
        {!isDone && <span className="nw-card" data-slot><span className="sr-only">다음 낱말이 올 자리</span><span aria-hidden>?</span></span>}
      </p>
      <div className="needs-script flex flex-wrap gap-2 px-4">
        <button ref={rerollRef} type="button" className="stage-control nw-go" onClick={reroll}><Dice />다시 뽑기</button>
        <button type="button" className="stage-control" aria-disabled={isDone || undefined} onClick={() => !isDone && rollOnce()}>주사위로 한 낱말</button>
        <button type="button" className="stage-control" aria-disabled={path.length === 0 || undefined} onClick={() => path.length > 0 && reset()}>처음부터 다시</button>
      </div>
      <div ref={optionsRef} role="group" aria-label="다음에 올 낱말 후보" className="nw-options">
        {options.map(({ word, weight }, i) => (
          <button key={`${run}-${word}`} type="button" className="nw-option" style={{ "--i": i } as CSSProperties} onClick={() => pick(i)}>
            <span className="nw-word">{word}</span>
            <span className="nw-bar" aria-hidden><i style={{ width: `${(weight / SCALE) * 100}%` }} /></span>
            <span className="sr-only">, 막대 열 칸 가운데 {COUNT_WORDS[weight]} 칸</span>
          </button>
        ))}
        {isDone && <p className="nw-end">마침표가 붙어 문장이 끝났어요. 더 고를 낱말이 없어요.</p>}
      </div>
      <p role="status" className="min-h-28 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-20">{explainStep(path, kind)}</p>
      {made.length > 0 && (
        <div className="nw-made">
          <p>같은 시작에서 지금까지 나온 문장</p>
          <ol>{made.map((sentence, i) => <li key={`${i}-${sentence}`}>{sentence}</li>)}</ol>
        </div>
      )}
      <noscript>
        <p className="border-t border-hairline px-4 py-3 text-[15px] leading-[1.75] text-on-surface-variant">
          스크립트가 꺼져 있어 누를 수는 없어요. 같은 시작에서 이런 문장들이 나올 수 있어요. {ALL_SENTENCES.join(" ")}
        </p>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{LAB_NOTE}</p>
    </figure>
  );
}
