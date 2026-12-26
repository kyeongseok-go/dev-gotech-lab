"use client";

import { useState } from "react";
import { type BuildStage, CASES, type CodeCase, explainCase, type RunStage, VERDICTS, verdictOf, type Way, waysOf, wayRow, WAYS_COLUMNS, WAYS_NOTE } from "@/lib/bun-ways";
import { RadioChips } from "./radio-chips";

const FIRST_PICK = "dotenv";

function BuildBox({ stage: { isStopped, detail, warnings } }: { stage: BuildStage }) {
  return (
    <li data-stage="build" data-state={isStopped ? "stopped" : "passed"} className="bun-stage">
      <span className="bun-step">빌드</span>
      <span className="bun-word">{isStopped ? "멈춤" : "됨"}</span>
      {detail && <code>{detail}</code>}
      {warnings !== undefined && <span className="bun-warning" data-any={warnings > 0 || undefined}>{warnings > 0 ? `경고 ${warnings}` : "경고 없음"}</span>}
    </li>
  );
}

function RunBox({ stage, isSilent }: { stage: RunStage | null; isSilent: boolean }) {
  const state = !stage ? "unreached" : stage.isError ? "stopped" : isSilent ? "silent" : "passed";
  return (
    <li data-stage="run" data-state={state} className="bun-stage">
      <span className="bun-step">실행</span>
      {stage?.isError && <span className="bun-word">오류</span>}
      {stage ? <code>{stage.output}</code> : <span>실행할 파일이 없어요</span>}
    </li>
  );
}

/** 한 방식의 시험 기록. bun run 은 견주는 기준이라 도장을 찍지 않는다 */
function WayRow({ one, way }: { one: CodeCase; way: Way }) {
  const verdict = verdictOf(one, way);
  return (
    <div data-way={way.id} className="bun-way">
      <p className="bun-way-head">
        <span>{way.name}</span>
        {way.id !== "run" && <strong className="bun-stamp" data-verdict={verdict}>{VERDICTS[verdict]}</strong>}
      </p>
      <ol className="bun-stages">
        {way.build && <BuildBox stage={way.build} />}
        <RunBox stage={way.run} isSilent={verdict === "silent"} />
      </ol>
    </div>
  );
}

function WaysTable() {
  return (
    <details className="trial-all">
      <summary>여덟 가지를 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="여덟 가지 코드의 결과">
        <table className="bun-table bun-ways-table">
          <thead><tr>{WAYS_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{CASES.map((one) => <tr key={one.id}>{wayRow(one).map((cell, i) => <td key={WAYS_COLUMNS[i]} data-whole>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

/** 코드 조각을 고르면 세 방식이 빌드에서 멈추는지, 실행하다 멈추는지, 조용히 달라지는지 보여 준다 */
export function ThreeWays() {
  const [caseId, setCaseId] = useState(FIRST_PICK);
  const [isFixed, setIsFixed] = useState(false);
  const one = CASES.find(({ id }) => id === caseId) ?? CASES[0];
  const pick = (id: string) => {
    setCaseId(id);
    setIsFixed(false);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="코드마다 세 방식의 결과 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">코드를 골라 보세요. 빌드에서 멈출까요, 실행하다 멈출까요?</figcaption>
      <div className="needs-script px-4 pt-4"><RadioChips legend="코드 조각" options={CASES.map(({ id, name }) => ({ value: id, name }))} picked={caseId} onPick={pick} /></div>
      <div className="bun-code" tabIndex={0} role="region" aria-label="고른 코드"><code>{one.code}</code></div>
      {/* 고를 때마다 새로 그려서 단계가 차례로 나타난다 */}
      <div key={`${one.id}-${isFixed}`} className="bun-ways">{waysOf(one, isFixed).map((way) => <WayRow key={way.id} one={one} way={way} />)}</div>
      <p role="status" className="min-h-[5.5rem] border-t border-hairline px-4 py-4 text-base leading-[1.7] text-on-surface sm:min-h-[4.5rem]">{explainCase(one, isFixed)}</p>
      {one.fix && (
        <div className="needs-script flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pb-4">
          <button type="button" className="stage-control bun-go" onClick={() => setIsFixed(!isFixed)}>{isFixed ? "고치기 전으로" : "고쳐서 다시"}</button>
          <span className="min-w-0 text-[15px] text-on-surface-variant"><code className="font-code text-[0.875em] [overflow-wrap:anywhere]">{one.fix.flag}</code> {isFixed ? "붙임" : "붙이기"}</span>
        </div>
      )}
      <WaysTable />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{WAYS_NOTE}</p>
    </figure>
  );
}
