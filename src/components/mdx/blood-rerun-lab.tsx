"use client";

import { useState } from "react";
import { EDITS, OUTCOME_NAMES, rerunCount, SHOP_NOTE, SHOP_TESTS, type Edit } from "@/lib/blood-tests";
import { RadioChips } from "./radio-chips";

function Result({ edit }: { edit: Edit }) {
  return (
    <>
      <p className="text-sm text-on-surface-muted">{edit.id === "none" ? "고치지 않은 코드" : "고친 곳"}</p>
      <p className="mt-1"><code className="blood-code">{edit.code}</code></p>
      <ul className="blood-tests">
        {SHOP_TESTS.map((test, index) => (
          <li key={test} data-outcome={edit.outcomes[index]}>
            <span className="font-semibold">{test}</span>
            <span className="text-sm">{OUTCOME_NAMES[edit.outcomes[index]]}</span>
          </li>
        ))}
      </ul>
      <p>시험 3개 가운데 {rerunCount(edit)}개를 다시 돌렸어요. {edit.told}</p>
    </>
  );
}

/** 코드에서 고칠 곳을 고르면 어느 시험이 다시 도는지 보여 준다. 모든 답을 보이지 않게 겹쳐 두어 골라도 아래 글이 밀리지 않는다 */
export function BloodRerunLab() {
  const [picked, setPicked] = useState<Edit["id"]>(EDITS[0].id);
  const edit = EDITS.find(({ id }) => id === picked) ?? EDITS[0];

  return (
    <figure className="my-8 border border-hairline" aria-label="고친 곳에 따라 다시 도는 시험 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        어디를 고쳐 볼까요? 시험 세 개 가운데 몇 개가 다시 돌까요?
      </figcaption>
      <div className="px-4 py-4">
        <RadioChips legend="고칠 곳" options={EDITS.map(({ id, name }) => ({ value: id, name }))} picked={picked} onPick={setPicked} />
      </div>
      <div className="blood-stack border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface">
        {EDITS.map((item) => <div key={item.id} aria-hidden className="blood-ghost"><Result edit={item} /></div>)}
        <div aria-live="polite"><Result edit={edit} /></div>
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{SHOP_NOTE}</p>
    </figure>
  );
}
