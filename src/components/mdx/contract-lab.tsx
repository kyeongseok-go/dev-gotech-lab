"use client";

import { useMemo, useState } from "react";
import { CANDIDATES, findBreach, isReallyMax, PROMISES, type PromiseId } from "@/lib/rattle";

const judge = (picked: readonly PromiseId[]) =>
  CANDIDATES.map((candidate) => ({ ...candidate, breach: findBreach(candidate.run, picked), isRight: isReallyMax(candidate.run) }));

type Verdict = ReturnType<typeof judge>[number];

const stampOf = ({ breach, isRight }: Verdict) => (breach ? "거절" : isRight ? "통과" : "틀렸는데 통과");

function summaryOf(verdicts: readonly Verdict[], hasPromise: boolean) {
  const slipped = verdicts.filter(({ breach, isRight }) => !breach && !isRight).length;
  return slipped > 0
    ? { title: `틀린 구현 ${slipped}개가 통과했어요`, body: hasPromise ? "코드는 약속을 정말로 지켰어요. 약속이 바라는 것을 다 말하지 않았을 뿐이에요." : "약속이 없으니 무엇이든 통과해요." }
    : { title: "큰 값만 남았어요", body: "두 약속을 모두 지키는 결과는 두 수 가운데 큰 값 하나뿐이에요." };
}

function CandidateRow({ verdict }: { verdict: Verdict }) {
  const { name, code, breach, isRight } = verdict;
  return (
    <li className="contract-row" data-out={Boolean(breach) || undefined}>
      <span className="min-w-0">
        <span className="block font-semibold text-on-surface">{name}</span>
        <code className="font-code text-[13px] text-on-surface-variant">{code}</code>
      </span>
      <span className="contract-gate" aria-hidden />
      <span className="contract-result">
        <strong className={!breach && !isRight ? "text-do-primary" : "text-on-surface"}>{stampOf(verdict)}</strong>
        {breach && <span className="block text-sm text-on-surface-muted">x={breach.input[0]}, y={breach.input[1]}이면 {breach.got}</span>}
      </span>
    </li>
  );
}

/** 계약에 넣을 약속을 고르면, 어떤 구현이 그 약속을 지키는지 65,536칸을 모두 계산해 보여 준다 */
export function ContractLab() {
  const [picked, setPicked] = useState<readonly PromiseId[]>(["either"]);
  const verdicts = useMemo(() => judge(picked), [picked]);
  const { title, body } = summaryOf(verdicts, picked.length > 0);
  const toggle = (id: PromiseId) => setPicked((now) => (now.includes(id) ? now.filter((other) => other !== id) : [...now, id]));

  return (
    <figure className="my-8 border border-hairline" aria-label="계약을 바꾸면 어떤 구현이 통과하는지 확인하기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        &quot;둘 중 큰 값&quot;을 원해요. 어떤 약속을 적어야 할까요?
      </figcaption>
      <fieldset className="needs-script flex flex-wrap gap-2 px-4 pt-4">
        <legend className="sr-only">계약에 넣을 약속 고르기</legend>
        {PROMISES.map(({ id, label }) => (
          <label key={id} className="pick-chip">
            <input type="checkbox" autoComplete="off" className="sr-only" checked={picked.includes(id)} onChange={() => toggle(id)} />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="px-4 py-4">
        <code className="contract-card">
          <span className="block">fn max(x: u8, y: u8) -&gt; u8</span>
          {PROMISES.filter(({ id }) => picked.includes(id)).map(({ id, clause }) => (
            <span key={id} className="contract-clause">ensures {"{"} {clause} {"}"}</span>
          ))}
          {picked.length === 0 && <span className="contract-clause text-on-surface-muted">약속 없음</span>}
        </code>
      </div>
      <ul className="border-t border-hairline">
        {verdicts.map((verdict) => <CandidateRow key={verdict.name} verdict={verdict} />)}
      </ul>
      <p role="status" className="px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
        <strong className="block text-lg text-on-surface">{title}</strong>
        {body}
      </p>
      <noscript>
        <p className="px-4 pb-4 text-[15px] leading-relaxed text-on-surface-variant">
          &quot;둘보다 작지 않음&quot;만 요구하면 늘 255를 돌려주는 코드가 통과하고, <strong>둘 다 요구하면 큰 값만 통과해요.</strong>
        </p>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        ⊎는 &quot;또는&quot;, ×는 &quot;그리고&quot;예요. 조항은 Rattle 안내서의 표기를 따라 제가 적었고 Rattle로 돌려 보지는 않았어요. 통과와 거절은 이 페이지가 입력 65,536쌍을 모두 계산한 결과예요.{" "}
        실제 검증기는 반례를 찾아서가 아니라 증명을 확인하지 못해서 거절해요. 그래서 맞는 코드도 증명이 없으면 거절돼요.
      </p>
    </figure>
  );
}
