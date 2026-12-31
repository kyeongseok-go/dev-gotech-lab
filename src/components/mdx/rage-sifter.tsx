"use client";

import { useState } from "react";
import { explainSift, PIECES, sift, SIFT_NOTE, SIFTS, todosOf, type Piece, type Sift } from "@/lib/rage-sifter";

function Speech({ pieces }: { pieces: readonly Piece[] }) {
  return pieces.map(({ kind, text }) => (
    <span key={text}>
      <span className="rage-piece" data-kind={kind}>{text}</span>{" "}
    </span>
  ));
}

function Result({ id }: { id: Sift }) {
  const todos = todosOf(sift(id));
  return (
    <>
      <p>{explainSift(id)}</p>
      {todos.length > 0 && (
        <ol className="mt-2 list-decimal pl-5">
          {todos.map((todo) => <li key={todo}>{todo}</li>)}
        </ol>
      )}
    </>
  );
}

/** 화난 부탁에서 화만, 또는 조건만 남겨 본다. 가장 긴 상태를 보이지 않게 깔아 두어 골라도 아래 글이 밀리지 않는다 */
export function RageSifter() {
  const [picked, setPicked] = useState<Sift>("all");

  return (
    <figure className="my-8 border border-hairline" aria-label="화난 말에서 조건 골라내기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        화를 빼면 무엇이 남을까요? 세 가지로 바꿔 보세요.
      </figcaption>

      <fieldset className="px-4 py-4">
        <legend className="sr-only">남길 말 고르기</legend>
        <div className="flex flex-wrap gap-2">
          {SIFTS.map(({ id, name }) => (
            <label key={id} className="pick-chip">
              <input type="radio" autoComplete="off" name="rage-sift" className="sr-only" checked={picked === id} onChange={() => setPicked(id)} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="rage-stack rage-speech">
        <p aria-hidden className="rage-ghost"><Speech pieces={PIECES} /></p>
        <p className="rage-live"><Speech pieces={sift(picked)} /></p>
      </div>

      <div className="rage-stack border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface">
        <div aria-hidden className="rage-ghost"><Result id="all" /></div>
        <div aria-live="polite"><Result id={picked} /></div>
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        주홍색 밑줄이 조건이에요. {SIFT_NOTE}
      </p>
    </figure>
  );
}
