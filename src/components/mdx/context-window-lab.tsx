"use client";

import { type CSSProperties, useState } from "react";
import {
  type Block, explain, gaugeLine, isFresh, LAB_NOTE, LAST_TURN, LIMITS, type Mode, MODES, outcomeLines, type Size, SIZES, TABLE_COLUMNS, tableRows, viewAt, WHO_NAMES,
} from "@/lib/context-window";
import { RadioChips } from "./radio-chips";

/** 토큰 하나의 높이(px). explainer-ai-basics.css 의 --cw-unit 과 같아야 한다 */
const UNIT = 2.2;
const LINE = 16;

interface LabState {
  turn: number;
  size: Size;
  mode: Mode;
  /** 누를 때마다 올려, 창에 든 블록을 다시 읽는 움직임이 매번 처음부터 돌게 한다 */
  run: number;
}

const FIRST: LabState = { turn: 0, size: "small", mode: "push", run: 0 };

/** 창 안의 블록 하나. 높이가 토큰 수를 따르고, 글은 그 높이에 드는 줄만큼만 보인다 */
function BlockItem({ block: { who, text, tokens }, index, run, fresh }: { block: Block; index: number; run: number; fresh: boolean }) {
  const lines = Math.max(1, Math.floor((tokens * UNIT) / LINE));
  return (
    <li className="cw-block" data-who={who} data-fresh={fresh || undefined} data-tiny={tokens * UNIT < LINE || undefined} style={{ "--tokens": tokens, "--lines": lines, "--i": index } as CSSProperties}>
      <span className="cw-who">{WHO_NAMES[who]}</span>
      <span className="cw-text">{text}</span>
      <span className="cw-count">{tokens}<span className="sr-only">토큰</span></span>
      <i key={run} className="cw-scan" aria-hidden />
    </li>
  );
}

/** 대화가 쌓이는 창. "한마디 더"를 누를 때마다 창에 든 블록을 모두 다시 읽고, 넘치면 밀어내거나 줄여 적는다 */
export function ContextWindowLab() {
  const [{ turn, size, mode, run }, setState] = useState<LabState>(FIRST);
  const view = viewAt(turn, size, mode);
  const isDone = turn === LAST_TURN;
  const answer = view.blocks.filter(({ who }) => who === "ai").at(-1);
  const change = (patch: Partial<LabState>) => setState({ turn, size, mode, ...patch, run: run + 1 });
  return (
    <figure className="my-8 border border-hairline" aria-label="대화가 쌓이는 창">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">말을 보낼 때마다 AI가 무엇을 읽는지 보세요</figcaption>
      <div className="needs-script cw-lab">
        <div className="cw-side">
          <RadioChips legend="창이 차면" options={MODES} picked={mode} onPick={(value) => change({ mode: value })} />
          <RadioChips legend="창 크기 (토큰)" options={SIZES} picked={size} onPick={(value) => change({ size: value })} />
          <div className="needs-script flex flex-wrap gap-2">
            <button type="button" className="stage-control cw-go" aria-disabled={isDone || undefined} onClick={() => !isDone && change({ turn: turn + 1 })}>한마디 더</button>
            <button type="button" className="stage-control" aria-disabled={turn === 0 || undefined} onClick={() => turn > 0 && change({ turn: 0 })}>처음부터</button>
          </div>
          <dl className="cw-stats">
            <div><dt>보낸 말</dt><dd>{turn}번</dd></div>
            <div data-kind="read"><dt>이번에 읽은 양</dt><dd>{view.read}토큰</dd></div>
            <div><dt>지금까지 읽은 양을 다 더하면</dt><dd>{view.readTotal}토큰</dd></div>
          </dl>
        </div>
        <div className="cw-stage">
          <div className="cw-gone">
            <p>창 밖 <span>AI가 읽지 못하는 말 {view.gone.length}개</span></p>
            <ol aria-label="창 밖으로 나간 말">
              {view.gone.map(({ id, who, text }) => <li key={id}><b>{WHO_NAMES[who]}</b>{text}</li>)}
            </ol>
          </div>
          <p className="cw-gauge">AI가 보는 창 <span>{gaugeLine(view)}</span></p>
          <ol className="cw-frame" aria-label={`창 안의 블록 ${view.blocks.length}개`} style={{ "--limit": LIMITS[size] } as CSSProperties}>
            {view.blocks.map((block, i) => <BlockItem key={block.id} block={block} index={i} run={run} fresh={isFresh(view, block)} />)}
          </ol>
          {/* 짧은 답은 블록이 낮아 글이 잘 안 보이므로 창 아래에 한 번 더 적는다 */}
          <p className="cw-answer"><b>방금 받은 답</b>{answer ? answer.text : "아직 없어요"}</p>
        </div>
      </div>
      <p role="status" className="needs-script min-h-40 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-28">{explain(view, mode)}</p>
      <noscript>
        <div className="cw-plain">
          <p>스크립트가 꺼져 있어 누를 수는 없어요. 차례마다 AI가 읽는 양을 표로 적어요.</p>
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
