"use client";

import { useState } from "react";
import { BENCH_COLUMNS, BENCH_NOTE, benchRow, type BenchRun, type CondId, CONDS, costText, ratioText, runOf, RUNS, runsOf, secondsText, type ShotKind, shotOf, type TaskId, TASKS } from "@/lib/skill-bench";
import { RadioChips } from "./radio-chips";

const taskOptions = TASKS.map(({ id, name }) => ({ value: id, name }));
const condOptions = CONDS.map(({ id, name }) => ({ value: id, name }));

function Shot({ run, kind }: { run: BenchRun; kind: ShotKind }) {
  const shot = shotOf(run, kind);
  return (
    <div className={`bench-shot bench-${kind}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={shot.src} src={shot.src} width={shot.width} height={shot.height} alt={shot.alt} loading="lazy" decoding="async" />
    </div>
  );
}

function Numbers({ run }: { run: BenchRun }) {
  const items = [
    { name: "비용(정가 추정)", value: costText(run), sub: ratioText(run, "costUsd") },
    { name: "걸린 시간", value: secondsText(run), sub: ratioText(run, "seconds") },
    { name: "그려진 글꼴", value: `${run.fonts}종`, sub: "웹 글꼴은 아홉 번 모두 0개" },
    { name: "가장 큰 글자", value: `${run.biggestPx}px`, sub: "1440px 화면에서 잰 값" },
  ];
  return (
    <dl className="bench-numbers">
      {items.map(({ name, value, sub }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd><strong className="tabular">{value}</strong><span>{sub}</span></dd>
        </div>
      ))}
    </dl>
  );
}

/** 아홉 번의 값. 스크립트가 꺼져 있어도 펼칠 수 있다 */
function AllNumbers() {
  return (
    <details className="trial-all">
      <summary>아홉 번의 숫자를 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="아홉 번의 숫자">
        <table className="bench-table">
          <thead><tr>{BENCH_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{RUNS.map((run) => <tr key={run.id}>{benchRow(run).map((cell, i) => <td key={BENCH_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

/** 과제, 조건, 회차를 고르면 그 실행의 캡처와 숫자를 보여 준다 */
export function SkillBench() {
  const [task, setTask] = useState<TaskId>("bakery");
  const [cond, setCond] = useState<CondId>("none");
  const [round, setRound] = useState(1);
  const run = runOf(task, cond, round);
  const rounds = runsOf(task, cond).map(({ round: value }) => ({ value, name: `${value}회차` }));

  return (
    <figure className="my-8 border border-hairline" aria-label="과제와 조건을 고르면 바뀌는 화면과 숫자">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        같은 주문을 조건만 바꿔 돌린 결과예요. 골라서 견줘 보세요
      </figcaption>
      <div className="grid gap-4 px-4 pt-4">
        <RadioChips legend="과제 고르기" options={taskOptions} picked={task} onPick={setTask} />
        <RadioChips legend="조건 고르기" options={condOptions} picked={cond} onPick={setCond} />
        {rounds.length > 1
          ? <RadioChips legend="회차 고르기" options={rounds} picked={run.round} onPick={setRound} />
          : <p className="needs-script text-[15px] text-on-surface-variant">이 과제는 조건마다 한 번만 돌렸어요.</p>}
      </div>
      <p className="bench-order"><span>넣은 주문</span>{TASKS.find(({ id }) => id === task)!.order}</p>
      <div className="bench-shots">
        <Shot run={run} kind="desk" />
        <Shot run={run} kind="phone" />
      </div>
      <Numbers run={run} />
      <p role="status" className="px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">{run.look}</p>
      <AllNumbers />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{BENCH_NOTE}</p>
    </figure>
  );
}
