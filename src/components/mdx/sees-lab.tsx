"use client";

import { useState } from "react";
import { type Sight, SIGHTS, type Viewer } from "@/lib/pickle";

const VIEWERS: [Viewer, string][] = [["model", "AI 모델"], ["company", "피클 회사"], ["me", "나"]];
const VERDICTS: Record<Sight, string> = { open: "보여요", half: "장담 못 해요", shut: "가려요", unknown: "못 찾았어요" };

function Eye({ sight }: { sight: Sight }) {
  return (
    <svg viewBox="0 0 72 44" aria-hidden className="sees-eye" data-sight={sight}>
      <g className="sees-ball">
        <path d="M4 22Q36 -8 68 22Q36 52 4 22z" className="ink-line frame-paper" />
        <circle cx="36" cy="22" r="11" className="mark-fill" />
        <circle cx="36" cy="22" r="4.5" className="ink-fill" />
      </g>
      <path d="M4 22Q36 -8 68 22z" className="sees-half" />
      <path d="M4 20Q36 44 68 20M14 28l-5 7M27 32l-2 8M45 32l2 8M58 28l5 7" className="ink-line sees-shut" />
      <text x="36" y="32" textAnchor="middle" className="sees-unknown">?</text>
    </svg>
  );
}

/** 정보 하나를 고르면 모델, 회사, 내가 각각 볼 수 있는지 눈으로 보여 준다 */
export function SeesLab() {
  const [picked, setPicked] = useState(0);
  const { views } = SIGHTS[picked];
  return (
    <figure className="my-8 border border-hairline" aria-label="내 정보가 누구에게 보이는지 확인하기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        이 정보는 누구에게 보일까요? 하나씩 눌러 보세요
      </figcaption>
      <fieldset className="flex flex-wrap gap-2 border-b border-hairline px-4 py-4">
        <legend className="sr-only">정보 고르기</legend>
        {SIGHTS.map(({ name }, i) => (
          <label key={name} className="pick-chip">
            <input type="radio" autoComplete="off" name="pickle-sight" className="sr-only" checked={picked === i} onChange={() => setPicked(i)} />
            {name}
          </label>
        ))}
      </fieldset>
      <ul aria-live="polite" className="grid sm:grid-cols-3">
        {VIEWERS.map(([viewer, label]) => {
          const { sight, why } = views[viewer];
          return (
            <li key={viewer} className="sees-viewer">
              <Eye sight={sight} />
              <div>
                <p className="text-[15px] text-on-surface-variant">{label}</p>
                <p className={`text-lg font-semibold ${sight === "half" ? "text-do-primary" : "text-on-surface"}`}>{VERDICTS[sight]}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-on-surface-variant">{why}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        처리방침, 도움말, 공개 저장소에 적힌 내용이에요. 외부 기관이 검증한 자료는 찾지 못했어요.
      </p>
    </figure>
  );
}
