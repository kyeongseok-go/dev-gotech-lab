"use client";

import { useState } from "react";
import { ALL, BASE, BASE_NAME, COPY_DONE, COPY_FAILED, countsOf, explain, LAB_NOTE, NONE, requestText, type SlotId, SLOTS, TABLE_COLUMNS, tableRows, toggle } from "@/lib/ask-well";

interface LabState {
  on: readonly SlotId[];
  /** 방금 켠 칸. 그 줄만 들어오는 움직임을 보여 준다 */
  fresh: readonly SlotId[];
  copied: "idle" | "done" | "failed";
}

const FIRST: LabState = { on: NONE, fresh: NONE, copied: "idle" };
const COPY_LINES = { idle: "", done: COPY_DONE, failed: COPY_FAILED } as const;

/** 한 줄짜리 요청에 칸을 하나씩 켜면 요청문이 채워진다. 요청문만 보여 주고 AI의 답은 보여 주지 않는다 */
export function AskWellLab() {
  const [{ on, fresh, copied }, setState] = useState<LabState>(FIRST);
  const counts = countsOf(on);
  const isOn = (id: SlotId) => on.includes(id);
  const flip = (id: SlotId) => setState({ on: toggle(on, id), fresh: isOn(id) ? NONE : [id], copied: "idle" });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(requestText(on));
      setState({ on, fresh: NONE, copied: "done" });
    } catch {
      // 권한이 없거나 오래된 브라우저다. 글은 화면에 있으니 직접 고르라고 알린다
      setState({ on, fresh: NONE, copied: "failed" });
    }
  };
  return (
    <figure className="my-8 border border-hairline" aria-label="한 줄 요청에 칸 채우기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">칸을 켜면 요청문에 무엇이 더해지는지 보세요</figcaption>
      <div className="needs-script aw-controls">
        <fieldset>
          <legend className="mb-2 text-[15px] text-on-surface-variant">채울 칸</legend>
          <div className="aw-picks flex flex-wrap gap-2">
            {SLOTS.map(({ id, name }) => (
              <label key={id} className="pick-chip">
                <input type="checkbox" autoComplete="off" className="sr-only" checked={isOn(id)} onChange={() => flip(id)} />
                {/* 체크 표시는 꾸밈이다. 켜짐과 꺼짐은 체크박스가 알린다. 자리를 늘 차지해서 켤 때 칩이 밀리지 않는다 */}
                <span className="aw-tick" aria-hidden>✓</span>
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="stage-control" aria-disabled={counts.filled === SLOTS.length || undefined} onClick={() => counts.filled < SLOTS.length && setState({ on: ALL, fresh: ALL.filter((id) => !isOn(id)), copied: "idle" })}>모두 켜기</button>
          <button type="button" className="stage-control" aria-disabled={counts.filled === 0 || undefined} onClick={() => counts.filled > 0 && setState({ on: NONE, fresh: NONE, copied: "idle" })}>모두 끄기</button>
        </div>
      </div>
      <div className="aw-paper">
        <ol className="aw-sheet" aria-label="요청문">
          <li data-on><span className="aw-name">{BASE_NAME}</span><span className="aw-text">{BASE}</span></li>
          {SLOTS.map(({ id, name, text, missing }) => (
            <li key={id} data-on={isOn(id) || undefined} data-fresh={fresh.includes(id) || undefined}>
              <span className="aw-name">{name}</span>
              {isOn(id) ? <span className="aw-text">{text}</span> : <span className="aw-blank">비어 있어요. 요청문에 없는 것: {missing}</span>}
            </li>
          ))}
        </ol>
        <dl className="aw-counts">
          <div><dt>채운 칸</dt><dd>{SLOTS.length}칸 가운데 {counts.filled}칸</dd></div>
          <div><dt>글자</dt><dd>{counts.chars}자</dd></div>
          <div data-kind="tokens"><dt>토큰</dt><dd>{counts.tokens}토큰</dd></div>
        </dl>
        <div className="needs-script aw-copy">
          <button type="button" className="stage-control aw-go" onClick={copy}>요청문 복사</button>
          <p aria-live="polite">{COPY_LINES[copied]}</p>
        </div>
      </div>
      <p role="status" className="needs-script min-h-40 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-24">{explain(on)}</p>
      <noscript>
        <div className="cw-plain">
          <p>스크립트가 꺼져 있어 누를 수는 없어요. 칸을 위에서부터 하나씩 켰을 때 요청문이 어떻게 길어지는지 표로 적어요.</p>
          <table>
            <thead><tr>{TABLE_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
            <tbody>{tableRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={TABLE_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{LAB_NOTE}</p>
    </figure>
  );
}
