"use client";

import { useId, useState } from "react";
import { SCENES, STOP_WORDS, stopState, STOPS } from "@/lib/skill-effect";

/** 어디서 막혔는지 고르면 스킬이 어느 단계까지 갔는지 보여 준다 */
export function SkillPath() {
  const group = useId();
  const [picked, setPicked] = useState(1);
  const { title, evidence, todo, blockedAt } = SCENES[picked];

  return (
    <figure className="my-8 border border-hairline" aria-label="스킬이 열리고 도움이 되기까지의 네 단계">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        내 스킬은 어디서 막혔나요? 증상을 골라 보세요
      </figcaption>
      <fieldset className="needs-script flex flex-wrap gap-2 px-4 pt-4">
        <legend className="sr-only">막힌 자리 고르기</legend>
        {SCENES.map(({ pick }, i) => (
          <label key={pick} className="pick-chip">
            <input type="radio" autoComplete="off" name={group} className="sr-only" checked={picked === i} onChange={() => setPicked(i)} />
            {pick}
          </label>
        ))}
      </fieldset>
      <ol key={picked} className="path-stops">
        {STOPS.map(({ name, what }, i) => {
          const state = stopState(i, blockedAt);
          return (
            <li key={name} className="path-stop" data-state={state}>
              <span aria-hidden className="path-mark" />
              <span className="path-text">
                <strong className="block text-on-surface">{name}</strong>
                <span className="block text-sm leading-snug text-on-surface-muted">{what}</span>
                <span className="path-word">{STOP_WORDS[state]}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <div role="status" className="border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
        <p className="text-lg font-bold text-on-surface">{title}</p>
        <p>{evidence}</p>
        <p className="mt-2"><strong className="text-on-surface">해 볼 일</strong> {todo}</p>
      </div>
      <noscript>
        <ul className="grid gap-3 border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
          {SCENES.map((scene) => <li key={scene.pick}><strong className="text-on-surface">{scene.title}</strong> {scene.evidence} {scene.todo}</li>)}
        </ul>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        Claude Code 문서의 설명을 제가 네 단계로 나눠 그렸어요. 다른 에이전트는 목록을 다루는 방법이 다를 수 있어요.
      </p>
    </figure>
  );
}
