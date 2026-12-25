"use client";

import { useState } from "react";
import { type Cell, errorsIn, grade, isWrong, lengthOf, type Rules } from "@/lib/asr-score";
import { explainScore, MODELS, percent, RULE_NAMES, SAMPLES, SCORE_COLUMNS, SCORE_NOTE, scoreRows, STRICTEST_SHARE, totalOf } from "@/lib/asr-totals";
import { RadioChips } from "./radio-chips";

const RULES = Object.keys(RULE_NAMES) as (keyof Rules)[];
const LENIENT: Rules = { spaces: false, romans: false, digits: false };
/** 빈칸을 세면 교정부호처럼 표시한다 */
const shown = (char: string | null) => (char === " " ? "∨" : char);

/** 원고지. 위 칸이 정답, 아래 칸이 받아쓴 글자다 */
function Manuscript({ cells }: { cells: readonly Cell[] }) {
  return (
    <ol aria-hidden className="grid-paper">
      {cells.map((cell, i) => (
        <li key={i} data-wrong={isWrong(cell) || undefined}>
          <span>{shown(cell.truth)}</span>
          <span>{shown(cell.heard)}</span>
        </li>
      ))}
    </ol>
  );
}

function Totals({ rules }: { rules: Rules }) {
  return (
    <div className="border-t border-hairline px-4 py-4">
      <p className="text-[15px] text-on-surface-variant">같은 규칙으로 150문장을 모두 채점하면</p>
      <ul className="score-bars">
        {MODELS.map((model) => {
          const rate = totalOf(model, rules);
          return (
            <li key={model.id} data-model={model.id}>
              <span className="score-name">{model.name}</span>
              <strong>{percent(rate)}</strong>
              <span aria-hidden className="score-track"><span className="score-fill" style={{ transform: `scaleX(${rate / STRICTEST_SHARE})` }} /></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ScoreTable() {
  return (
    <details className="trial-all">
      <summary>여덟 가지 규칙의 점수를 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="규칙마다 150문장의 글자 오류율">
        <table className="score-table">
          <thead><tr>{SCORE_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{scoreRows().map(({ key, cells }) => <tr key={key}>{cells.map((cell, i) => <td key={SCORE_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

/** 받아쓴 글은 그대로 두고 채점 규칙만 바꾸면 점수가 어떻게 달라지는지 본다 */
export function ScoreRules() {
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  const [rules, setRules] = useState<Rules>(LENIENT);
  const sample = SAMPLES.find(({ id }) => id === sampleId) ?? SAMPLES[0];
  const cells = grade(sample.truth, sample.heard, rules);

  return (
    <figure className="my-8 border border-hairline" aria-label="채점 규칙에 따라 달라지는 점수 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">받아쓴 글은 그대로예요. 채점 규칙만 바꿔 보세요.</figcaption>
      <div className="needs-script grid gap-3 px-4 pt-4">
        <RadioChips legend="문장" options={SAMPLES.map(({ id, name }) => ({ value: id, name }))} picked={sampleId} onPick={setSampleId} />
        <fieldset>
          <legend className="text-[15px] text-on-surface-variant">이것도 틀린 것으로 치기</legend>
          <div className="flex flex-wrap gap-x-6">
            {RULES.map((rule) => (
              <label key={rule} className="score-check">
                <input type="checkbox" autoComplete="off" checked={rules[rule]} onChange={(event) => setRules({ ...rules, [rule]: event.target.checked })} />
                {RULE_NAMES[rule]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <p className="score-key"><span>위 칸은 정답, 아래 칸은 받아쓴 글자</span><span data-wrong>틀린 글자</span></p>
      <Manuscript cells={cells} />
      <p role="status" className="ear-status score-status">{explainScore(errorsIn(cells), lengthOf(cells))}</p>
      <p className="px-4 pb-4 text-[15px] leading-relaxed text-on-surface-variant">정답: {sample.truth}<br />받아쓴 글: {sample.heard}</p>
      <Totals rules={rules} />
      <ScoreTable />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{SCORE_NOTE}</p>
    </figure>
  );
}
