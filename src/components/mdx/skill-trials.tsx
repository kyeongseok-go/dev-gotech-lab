"use client";

import { useId, useState } from "react";
import { barShare, baselineOf, type BarKind, TRIALS, trialRows, type TrialView } from "@/lib/skill-effect";

const KIND_NAMES: Record<BarKind, string> = { none: "스킬 없음", skill: "스킬 있음", other: "스킬 아닌 방법" };

interface ChipsProps {
  legend: string;
  options: readonly string[];
  picked: number;
  onPick: (index: number) => void;
}

function Chips({ legend, options, picked, onPick }: ChipsProps) {
  const name = useId();
  return (
    <fieldset className="needs-script flex flex-wrap gap-2 px-4 pt-4">
      <legend className="sr-only">{legend}</legend>
      {options.map((option, i) => (
        <label key={option} className="pick-chip">
          <input type="radio" autoComplete="off" name={name} className="sr-only" checked={picked === i} onChange={() => onPick(i)} />
          {option}
        </label>
      ))}
    </fieldset>
  );
}

function Legend({ view }: { view: TrialView }) {
  const kinds = [...new Set(view.bars.map(({ kind }) => kind))];
  if (kinds.length < 2) return null;
  return (
    <p className="trial-legend">
      {kinds.map((kind) => <span key={kind}><span aria-hidden className="trial-key" data-kind={kind} />{KIND_NAMES[kind]}</span>)}
      {baselineOf(view) !== null && <span><span aria-hidden className="trial-key trial-key-line" />스킬 없을 때의 값</span>}
    </p>
  );
}

function Bars({ view }: { view: TrialView }) {
  const baseline = baselineOf(view);
  return (
    <div className="px-4 pt-5">
      <ul className="grid gap-4">
        {view.bars.map((bar) => (
          <li key={bar.label} className="trial-bar">
            <span className="flex items-baseline justify-between gap-3 text-[15px] text-on-surface">
              <span className="min-w-0 [overflow-wrap:anywhere]">{bar.label}</span>
              <strong className="shrink-0 tabular">{bar.text}</strong>
            </span>
            <span aria-hidden className="trial-track">
              <span className="trial-fill" data-kind={bar.kind} style={{ width: `${barShare(bar, view)}%` }} />
              {baseline !== null && bar.kind !== "none" && <span className="trial-line" style={{ left: `${baseline}%` }} />}
            </span>
          </li>
        ))}
      </ul>
      <p aria-hidden className="trial-axis"><span>0</span><span>{view.max / 2}</span><span>{view.max}{view.unit ?? "%"}</span></p>
    </div>
  );
}

/** 모든 조건의 값. 스크립트가 꺼져 있어도 펼칠 수 있다 */
function AllNumbers() {
  return (
    <details className="trial-all">
      <summary>모든 숫자를 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="세 실험의 모든 숫자">
        <table>
          <thead><tr><th scope="col">실험</th><th scope="col">무엇을</th><th scope="col">조건</th><th scope="col">값</th></tr></thead>
          <tbody>
            {trialRows().map(({ trial, view, label, text }) => (
              <tr key={`${trial}-${view}-${label}`}><td>{trial}</td><td>{view}</td><td>{label}</td><td>{text}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** 실험과 조건을 고르면 원문의 값으로 막대를 다시 그린다 */
export function SkillTrials() {
  const [trialIndex, setTrialIndex] = useState(0);
  const [viewIndex, setViewIndex] = useState(0);
  const trial = TRIALS[trialIndex];
  const view = trial.views[viewIndex];
  const pickTrial = (index: number) => {
    setTrialIndex(index);
    setViewIndex(0);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="실험과 조건을 고르면 바뀌는 막대">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        실험을 고르고, 무엇을 볼지 고르세요
      </figcaption>
      <Chips legend="실험 고르기" options={TRIALS.map(({ name }) => name)} picked={trialIndex} onPick={pickTrial} />
      <p className="trial-setup">
        {trial.setup}{" "}
        <a href={trial.source.href} target="_blank" rel="noopener noreferrer" className="prose-link whitespace-nowrap">{trial.source.label}</a>
      </p>
      <div className="border-t border-hairline">
        <Chips legend="무엇을 볼지 고르기" options={trial.views.map(({ label }) => label)} picked={viewIndex} onPick={setViewIndex} />
      </div>
      <div key={`${trial.id}-${view.id}`}>
        <Bars view={view} />
        <Legend view={view} />
      </div>
      <p role="status" className="px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
        <strong className="block text-lg text-on-surface">{view.title}</strong>
        {view.body}
      </p>
      <AllNumbers />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        세 실험은 과제, 모델, 채점이 모두 달라요. <strong className="font-semibold text-on-surface">같은 실험 안에서만 막대를 견주세요.</strong> 2026년 12월 25일에 원문에서 확인한 값이고, 제가 다시 재지는 않았어요.
      </p>
    </figure>
  );
}
