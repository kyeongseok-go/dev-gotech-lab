"use client";

import { type CSSProperties, useId, useState } from "react";
import { cellsOf, cutoffLabel, explain, FIRST, HEADLINES, kindOf, LAB_NOTE, modelOf, monthLabel, outcomeLines, type PickId, PICKS, REACH, stepMonth, TABLE_COLUMNS, tableRows, TODAY_LABEL, YEAR, zoneOf } from "@/lib/cutoff-band";

interface LabState {
  model: PickId;
  month: number;
  search: boolean;
}

/** 열두 달의 띠에서 모델의 학습 마감과 질문이 묻는 달을 견준다. 닿는 길만 보여 주고 AI의 답은 보여 주지 않는다 */
export function CutoffBandLab() {
  const [{ model, month, search }, setState] = useState<LabState>(FIRST);
  const group = useId();
  const picked = modelOf(model);
  const kind = kindOf(zoneOf(picked.month, month), search);
  const move = (delta: number) => setState({ model, search, month: stepMonth(month, delta) });
  return (
    <figure className="my-8 border border-hairline" aria-label="학습 마감과 검색을 보는 날짜 띠">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">질문이 묻는 달을 옮기고, 검색을 붙였다 떼어 보세요</figcaption>
      <div className="needs-script kc-controls">
        <fieldset>
          <legend className="mb-2 text-[15px] text-on-surface-variant">모델과 학습 마감</legend>
          <div className="flex flex-wrap gap-2">
            {PICKS.map((one) => (
              <label key={one.id} className="pick-chip kc-pick">
                <input type="radio" autoComplete="off" className="sr-only" name={`${group}-model`} checked={one.id === model} onChange={() => setState({ month, search, model: one.id as PickId })} />
                {one.name}<span className="kc-pick-when">{one.month}월</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="pick-chip kc-search">
          <input type="checkbox" autoComplete="off" className="sr-only" checked={search} onChange={() => setState({ model, month, search: !search })} />
          {/* 체크 표시는 꾸밈이다. 켜짐과 꺼짐은 체크박스가 알린다 */}
          <span className="aw-tick" aria-hidden>✓</span>
          검색 붙이기
        </label>
      </div>
      <div className="kc-stage">
        <fieldset className="kc-months">
          <legend className="mb-2 text-[15px] text-on-surface-variant">질문이 묻는 달 ({YEAR}년)</legend>
          <div className="kc-band" data-search={search || undefined}>
            {cellsOf(model, search).map(({ month: one, zone, bridged }) => (
              <label key={one} className="kc-cell" data-zone={zone} data-bridged={bridged || undefined} style={{ "--i": one - picked.month - 1 } as CSSProperties}>
                <input type="radio" autoComplete="off" className="sr-only" name={`${group}-month`} aria-label={monthLabel(one)} checked={one === month} onChange={() => setState({ model, search, month: one })} />
                <span className="kc-mark" aria-hidden>{zone === "edge" ? "마감" : ""}</span>
                <span className="kc-bridge" aria-hidden />
                <span className="kc-bar" aria-hidden />
                <span className="kc-num" aria-hidden>{one}</span>
              </label>
            ))}
          </div>
          <p className="kc-today" aria-hidden>{TODAY_LABEL}</p>
        </fieldset>
        <div className="needs-script kc-steps">
          <button type="button" className="stage-control" aria-disabled={month === 1 || undefined} onClick={() => move(-1)}>한 달 앞으로</button>
          <button type="button" className="stage-control" aria-disabled={month === 12 || undefined} onClick={() => move(1)}>한 달 뒤로</button>
        </div>
        <ul className="kc-key" aria-label="띠 읽는 법">
          <li data-key="inside">배운 글</li>
          <li data-key="outside">마감 뒤</li>
          <li data-key="bridge">검색으로 닿는 곳</li>
          <li data-key="here">묻는 달</li>
        </ul>
        <p className="kc-head" data-kind={kind}>{HEADLINES[kind]}</p>
        <dl className="kc-facts">
          <div><dt>묻는 때</dt><dd>{monthLabel(month)}</dd></div>
          <div><dt>학습 마감</dt><dd>{cutoffLabel(picked)}</dd></div>
          <div data-kind={kind}><dt>닿는 길</dt><dd>{REACH[kind]}</dd></div>
        </dl>
      </div>
      <p role="status" className="needs-script min-h-44 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-28">{explain(model, month, search)}</p>
      <noscript>
        <div className="cw-plain">
          <p>스크립트가 꺼져 있어 누를 수는 없어요. 확인한 모델의 학습 마감과, 마감 앞뒤에서 달라지는 네 가지 경우를 적어요.</p>
          <table>
            <thead><tr>{TABLE_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
            <tbody>{tableRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={TABLE_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
          </table>
          <ul>{outcomeLines().map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{LAB_NOTE}</p>
    </figure>
  );
}
