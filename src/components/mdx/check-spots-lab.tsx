"use client";

import { useState } from "react";
import { foundSpots, headline, isDone, isSpot, KINDS, kindOf, LAB_NOTE, leavesMark, PARTS, revealAll, SPOT_COLUMNS, spotRows, statusLine, toggle, toneLines } from "@/lib/check-spots";

interface LabState {
  marked: readonly string[];
  /** 방금 누른 토막 */
  last: string | null;
}

const FIRST: LabState = { marked: [], last: null };

/** 지어낸 글 한 장에서 확인할 곳을 눌러 형광펜을 칠한다. 칠한 곳이 틀렸다고 하지 않고, 무엇으로 확인하는지만 알려 준다 */
export function CheckSpotsLab() {
  const [{ marked, last }, setState] = useState<LabState>(FIRST);
  const found = foundSpots(marked);
  const done = isDone(marked);
  return (
    <figure className="my-8 border border-hairline" aria-label="확인할 곳에 형광펜 칠하기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">그럴듯한 글에서 확인해야 할 곳을 눌러 칠해 보세요</figcaption>
      <div className="cs-stage">
        <p className="cs-tag">연습용으로 지어낸 글</p>
        <p className="cs-sheet">
          {PARTS.map((part) => {
            const on = marked.includes(part.id);
            return (
              <button key={part.id} type="button" className="cs-part" data-kind={isSpot(part) ? "spot" : part.kind} aria-pressed={leavesMark(part) ? on : undefined} onClick={() => setState({ marked: toggle(marked, part.id), last: part.id })}>
                {part.text}
              </button>
            );
          })}
        </p>
        <div className="needs-script cs-steps">
          <button type="button" className="stage-control" aria-disabled={done || undefined} onClick={() => setState({ marked: revealAll(marked), last: null })}>남은 곳 보여 주기</button>
          <button type="button" className="stage-control" aria-disabled={marked.length === 0 || undefined} onClick={() => setState(FIRST)}>처음으로</button>
        </div>
        <ul className="cs-key" aria-label="표시 읽는 법">
          <li data-key="spot">확인할 곳</li>
          <li data-key="tone">자신 있게 들리게 하는 말</li>
        </ul>
        <p className="cs-head" data-done={done || undefined}>{headline(marked)}</p>
        <ol className="cs-found" aria-label="칠한 곳과 확인하는 법">
          {found.map(({ id, text, kind }) => (
            <li key={id}>
              <b>{kindOf(kind).label}</b>
              <span className="cs-quote">{text}</span>
              <span>{kindOf(kind).how}</span>
            </li>
          ))}
        </ol>
      </div>
      <p role="status" className="needs-script min-h-36 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-24">{statusLine(marked, last)}</p>
      <noscript>
        <div className="cw-plain">
          <p>스크립트가 꺼져 있어 누를 수는 없어요. 위 글에서 확인할 곳과 확인하는 법을 표로 적어요.</p>
          <table>
            <thead><tr>{SPOT_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
            <tbody>{spotRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={SPOT_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
          </table>
          <ul>{toneLines().map((one) => <li key={one}>{one}</li>)}</ul>
          <p>확인할 것은 {KINDS.map(({ label }) => label).join(", ")}의 다섯 가지예요.</p>
        </div>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{LAB_NOTE}</p>
    </figure>
  );
}
