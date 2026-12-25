"use client";

import { useEffect, useId, useState } from "react";
import { AgentLanes, TokenBar } from "./agent-lanes";
import { AGENT_COUNTS, BRIEF_COUNTS, detailOf, FIRST_AGENTS, headlineOf, MAX_AGENTS, MODEL_FORMULA, MODEL_LIMIT, MODEL_NOTICE, split, WORKS, type Work } from "@/lib/agent-split";

/** 슬라이더를 끄는 동안에는 알리지 않고, 이만큼 멈춘 뒤 한 번만 읽힌다 */
const ANNOUNCE_AFTER_MS = 600;

function useAnnouncement(text: string, isTouched: boolean): string {
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    if (!isTouched) return;
    const timer = setTimeout(() => setAnnounced(text), ANNOUNCE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [text, isTouched]);
  return announced;
}

function ValueTable({ counts }: { counts: readonly number[] }) {
  return (
    <table>
      <thead><tr><th scope="col">에이전트</th>{WORKS.map(({ name }) => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>
        {counts.map((n) => (
          <tr key={n}>
            <th scope="row">{n}개</th>
            {WORKS.map((work) => { const { minutes, tokenText } = split(work, n); return <td key={work.name}>{minutes}분<span>{tokenText}</span></td>; })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Assumptions() {
  return (
    <>
      <p>{MODEL_FORMULA} 토큰은 새 에이전트마다 배경을 다시 읽는다고 보고 더했어요.</p>
      <ul>
        {WORKS.map(({ name, serial, shared, merge, extraTokens }: Work) => (
          <li key={name}><strong>{name}</strong>: 나눌 수 없는 부분 {serial}분, 나눌 수 있는 부분 {shared}분, 하나 늘 때마다 합치기 {merge}분과 토큰 {extraTokens}배</li>
        ))}
      </ul>
    </>
  );
}

/** 일의 종류와 에이전트 수를 바꾸며 시간은 덜 줄고 토큰은 계속 느는 모습을 본다 */
export function AgentSplit() {
  const group = useId();
  const slider = useId();
  const [picked, setPicked] = useState(0);
  const [agents, setAgents] = useState(FIRST_AGENTS);
  const [isTouched, setIsTouched] = useState(false);
  const work = WORKS[picked];
  const { minutes, tokens, tokenText } = split(work, agents);
  const headline = headlineOf(work, agents);
  const detail = detailOf(work, agents);
  const announced = useAnnouncement(`${headline}. ${detail}`, isTouched);

  const pick = (i: number) => { setIsTouched(true); setPicked(i); };
  const call = (n: number) => { setIsTouched(true); setAgents(Math.min(MAX_AGENTS, Math.max(1, n))); };

  return (
    <figure className="my-8 border border-hairline" aria-label="일의 종류와 에이전트 수에 따른 시간과 토큰 모형">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        <span className="needs-script">일의 종류를 고르고, 에이전트를 늘려 보세요</span>
        <span className="agent-static">넓게 나뉘는 일을 에이전트 4개로 했을 때</span>
      </figcaption>
      <p className="agent-notice"><strong className="text-on-surface">{MODEL_NOTICE.strong}</strong> {MODEL_NOTICE.rest}</p>
      <div className="needs-script border-b border-hairline px-4 py-4">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">일의 종류 고르기</legend>
          {WORKS.map(({ name }, i) => (
            <label key={name} className="pick-chip">
              <input type="radio" autoComplete="off" name={group} className="sr-only" checked={picked === i} onChange={() => pick(i)} />
              {name}
            </label>
          ))}
        </fieldset>
        <p className="mt-3 text-[15px] text-on-surface-variant">예: {work.example}</p>
        <label htmlFor={slider} className="mt-3 block text-2xl font-bold tracking-tight text-on-surface">에이전트 {agents}개</label>
        <div className="agent-dial">
          <button type="button" className="stage-control" aria-label="에이전트 하나 빼기" aria-disabled={agents === 1} onClick={() => call(agents - 1)}>−</button>
          <input id={slider} type="range" autoComplete="off" aria-label="에이전트 수" aria-valuetext={`에이전트 ${agents}개, 약 ${minutes}분, 토큰 ${tokenText}`} min={1} max={MAX_AGENTS} step={1} value={agents}
            onChange={(e) => call(Number(e.target.value))} className="h-11 w-full min-w-0 cursor-pointer accent-[var(--do-primary)]" />
          <button type="button" className="stage-control" aria-label="에이전트 하나 더하기" aria-disabled={agents === MAX_AGENTS} onClick={() => call(agents + 1)}>+</button>
        </div>
      </div>
      <div className="px-4 pb-4 pt-4">
        <p className="agent-value"><span>걸린 시간</span><strong>약 {minutes}분</strong></p>
        <AgentLanes work={work} agents={agents} />
        <p className="agent-value mt-6"><span>쓴 토큰</span><strong>{tokenText}</strong></p>
        <TokenBar tokens={tokens} />
        <p aria-hidden className="mt-1.5 text-sm text-on-surface-muted">한 칸이 하나일 때 쓰는 양이에요</p>
      </div>
      <div className="agent-result">
        <p className="text-lg font-bold text-on-surface">{headline}</p>
        <p>{detail}</p>
      </div>
      <p role="status" className="sr-only">{announced}</p>
      <noscript><div className="agent-table border-t border-hairline"><ValueTable counts={BRIEF_COUNTS} /></div></noscript>
      <details className="trial-all">
        <summary>모든 값과 계산 방법 보기</summary>
        <div className="agent-table"><ValueTable counts={AGENT_COUNTS} /></div>
        <div className="agent-how"><Assumptions /></div>
      </details>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        {MODEL_LIMIT} 졸린 로봇은 일하는 시간보다 기다리는 시간이 더 긴 에이전트예요.
      </p>
    </figure>
  );
}
