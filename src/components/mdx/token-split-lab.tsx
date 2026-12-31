"use client";

import { type CSSProperties, useState } from "react";
import { BAR_MAX, type Chip, chipsOf, countLine, DEFAULT_ID, explain, LAB_NOTE, type Measured, sampleById, SAMPLES, splitChars, splitNote } from "@/lib/token-split";

const COUNTS = [["글자", "chars"], ["토큰", "tokens"]] as const;

/** 토막 하나. 글자 중간에서 갈린 토막은 그 글자를 바이트의 몫만큼만 보여 준다 */
function ChipItem({ chip: { lead, text, slices, spoken }, index }: { chip: Chip; index: number }) {
  return (
    <li className="ts-chip" data-cut={slices ? (slices[0].from === 0 ? "end" : "start") : undefined} style={{ "--i": index } as CSSProperties}>
      {lead && <span className="ts-gap" aria-hidden />}
      {slices ? (
        <>
          {slices.map(({ char, from, to }) => (
            <span key={char} className="ts-slice" aria-hidden style={{ "--from": from, "--to": to } as CSSProperties}><span>{char}</span></span>
          ))}
          <span className="sr-only">{spoken}</span>
        </>
      ) : text || <span className="sr-only">{spoken}</span>}
    </li>
  );
}

/** 문장 하나: 원래 문장, 쪼개진 토막, 글자 수와 토큰 수 */
function Row({ name, measured }: { name: string; measured: Measured }) {
  return (
    <section className="ts-row" aria-label={`${name} 문장`}>
      <p className="ts-text"><span className="ts-lang">{name}</span>{measured.text}</p>
      <ol className="ts-chips" aria-label={`토큰 ${measured.tokens}개`}>
        {chipsOf(measured).map((chip, i) => <ChipItem key={i} chip={chip} index={i} />)}
      </ol>
      <dl className="ts-counts">
        {COUNTS.map(([label, field]) => (
          <div key={field} data-kind={field}>
            <dt>{label}</dt>
            <dd>{measured[field]}</dd>
            <span className="ts-bar" aria-hidden><i style={{ width: `${(measured[field] / BAR_MAX) * 100}%` }} /></span>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** 미리 세어 둔 예문을 고르면 토큰으로 쪼개진 토막과 글자 수, 토큰 수를 보여 준다 */
export function TokenSplitLab() {
  const [id, setId] = useState(DEFAULT_ID);
  const [withEnglish, setWithEnglish] = useState(false);
  const sample = sampleById(id);
  const note = splitNote(splitChars(sample.ko));
  return (
    <figure className="my-8 border border-hairline" aria-label="문장을 토큰으로 쪼개 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">예문을 고르면 토큰으로 쪼개진 모습이 보여요</figcaption>
      <div role="group" aria-label="예문 고르기" className="needs-script ts-picks">
        {SAMPLES.map(({ id: one, label }) => (
          <button key={one} type="button" className="ts-pick" aria-pressed={one === id} onClick={() => setId(one)}>{label}</button>
        ))}
      </div>
      <div className="needs-script px-4 pb-1">
        <button type="button" className="stage-control ts-pair" aria-pressed={withEnglish} aria-disabled={!sample.en || undefined} onClick={() => sample.en && setWithEnglish(!withEnglish)}>영어와 나란히</button>
      </div>
      <div key={id} className="ts-rows">
        <Row name="한국어" measured={sample.ko} />
        {withEnglish && sample.en && <Row name="영어" measured={sample.en} />}
      </div>
      <p role="status" className="min-h-24 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-16">{explain(sample, withEnglish)}</p>
      {note && <p className="ts-split-note">{note}</p>}
      <noscript>
        <p className="border-t border-hairline px-4 py-3 text-[15px] leading-[1.75] text-on-surface-variant">
          스크립트가 꺼져 있어 다른 예문을 고를 수는 없어요. 세어 둔 숫자만 적어요. {SAMPLES.map(({ ko }) => `${ko.text} (${countLine(ko)})`).join(", ")}
        </p>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{LAB_NOTE}</p>
    </figure>
  );
}
