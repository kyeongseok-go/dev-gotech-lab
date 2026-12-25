"use client";

import { useId, useState } from "react";
import { MANUAL, type ManualLine, spotResult, SUSPECT_COUNT } from "@/lib/skill-safety";

function Line({ line, isOpen, onToggle }: { line: ManualLine; isOpen: boolean; onToggle: () => void }) {
  const id = useId();
  const { text, isSuspect, why } = line;
  return (
    <li className="spot-line" data-verdict={isOpen ? (isSuspect ? "suspect" : "fine") : undefined}>
      <button type="button" className="spot-button" onClick={onToggle} aria-expanded={isOpen} aria-controls={isOpen ? id : undefined}>{text}</button>
      {isOpen && (
        <p id={id} className="spot-why">
          <strong className={isSuspect ? "text-do-primary" : "text-on-surface"}>{isSuspect ? "수상해요" : "괜찮아요"}</strong> {why}
        </p>
      )}
    </li>
  );
}

/** 지어낸 스킬 설명서에서 수상한 줄을 눌러 찾는다 */
export function SkillSpotter() {
  const [opened, setOpened] = useState<readonly number[]>([]);
  /** 직접 눌러 본 줄. 닫아도 남고, 정답을 펼친 것은 세지 않는다 */
  const [pressed, setPressed] = useState<readonly number[]>([]);
  const { found, isDone } = spotResult(pressed);
  const toggle = (index: number) => {
    const isOpen = opened.includes(index);
    setOpened(isOpen ? opened.filter((other) => other !== index) : [...opened, index]);
    if (!isOpen && !pressed.includes(index)) setPressed([...pressed, index]);
  };
  const reset = () => {
    setOpened([]);
    setPressed([]);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="지어낸 스킬 설명서에서 수상한 줄 찾기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        React 코드를 검토해 준다는 스킬이에요. 수상한 줄은 어디일까요?
      </figcaption>
      <p className="spot-file">SKILL.md <span>지어낸 예시</span></p>
      <ol className="needs-script">
        {MANUAL.map((line, i) => <Line key={line.text} line={line} isOpen={opened.includes(i)} onToggle={() => toggle(i)} />)}
      </ol>
      <div className="needs-script flex flex-wrap items-center gap-2 border-t border-hairline px-4 py-3">
        <p role="status" className="mr-auto text-[15px] text-on-surface-variant">
          누르면 까닭이 나와요. 수상한 줄 {SUSPECT_COUNT}개 가운데 <strong className="tabular text-on-surface">{found}개</strong>
          {isDone && <strong className="text-on-surface">, 모두 찾았어요</strong>}
        </p>
        <button type="button" className="stage-control" onClick={reset}>처음으로</button>
        <button type="button" className="stage-control" onClick={() => setOpened(MANUAL.map((_, i) => i))}>정답 모두 보기</button>
      </div>
      <noscript>
        <ul className="list-disc py-4 pr-4 pl-10 text-[15px] leading-[1.75] text-on-surface-variant">
          {MANUAL.map(({ text, isSuspect, why }) => <li key={text}><strong>{text}</strong> {isSuspect ? "수상해요." : "괜찮아요."} {why}</li>)}
        </ul>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        이 글을 위해 지어낸 설명서예요. 다만 Bash(node *) 허락과 느낌표 명령은 JFrog가 분석한 악성 스킬에도 있었어요. 수상한 줄이 없다고 안전하다는 뜻도 아니에요. 딸린 스크립트까지 읽어야 해요.
      </p>
    </figure>
  );
}
