"use client";

import { useState } from "react";
import { explainShelf, inMb, PACKAGES, SHELF_COLUMNS, SHELF_NOTE, type Shelf, type ShelfBox, shelfRow, type ShelfStep, shelves } from "@/lib/uv-shelf";
import { RadioChips } from "./radio-chips";

const FIRST_PICK = "openai";

/** 상자 하나와 거기 매단 이름표. 이전 상자에 붙는 둘째 이름표가 "함께 쓴다"는 뜻이다 */
function Box({ box: { width, tags, isNew } }: { box: ShelfBox }) {
  return (
    <div className="uv-box" data-new={isNew || undefined} style={{ width: `${width}%` }}>
      <span className="uv-carton">
        <svg viewBox="0 0 32 12" className="uv-hand"><rect x="1" y="1" width="30" height="10" rx="5" className="ink-line frame-paper" /></svg>
        <svg viewBox="0 0 28 24" className="uv-up"><path d="M8 18V4M3 9l5-5 5 5M20 18V4M15 9l5-5 5 5M2 22h24" className="ink-line" /></svg>
      </span>
      {tags.map((tag, i) => (
        <span key={tag} className="uv-hanger" data-new={isNew || i > 0 || undefined} data-shared={i > 0 || undefined}><span className="uv-tag">{tag}</span></span>
      ))}
    </div>
  );
}

function Rack({ shelf: { version, total, boxes } }: { shelf: Shelf }) {
  return (
    <div data-shelf={version} className="uv-bay">
      <p className="uv-plate"><span>uv {version}</span><strong>{inMb(total)}</strong></p>
      <div className="uv-rack">{boxes.map((box) => <Box key={box.isNew ? "new" : "old"} box={box} />)}</div>
    </div>
  );
}

function ShelfTable() {
  return (
    <details className="trial-all">
      <summary>여덟 패키지를 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="여덟 패키지의 크기와 파일 수">
        <table className="uv-table">
          <thead><tr>{SHELF_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{PACKAGES.map((pack) => <tr key={pack.name}>{shelfRow(pack).map((cell, i) => <td key={SHELF_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

/** 같은 패키지의 두 버전을 차례로 깔며 두 창고에 쌓이는 양을 견준다. 처음에는 다 깐 모습을 보여 준다 */
export function SharedShelf() {
  const [name, setName] = useState(FIRST_PICK);
  const [step, setStep] = useState<ShelfStep>(2);
  const pack = PACKAGES.find((one) => one.name === name) ?? PACKAGES[0];
  const actions = [
    { label: "이전 버전 깔기", to: 1, isReady: step === 0 },
    { label: "새 버전 깔기", to: 2, isReady: step === 1 },
    { label: "처음으로", to: 0, isReady: step > 0 },
  ] as const;
  const pick = (next: string) => {
    setName(next);
    setStep(0);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="버전을 올리면 창고에 무엇이 더해지는지 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">버전을 하나 올리면 창고에 무엇이 더 쌓이는지 차례로 깔아 보세요</figcaption>
      <div className="needs-script grid gap-4 px-4 pt-4">
        <RadioChips legend="패키지" options={PACKAGES.map((one) => ({ value: one.name, name: one.name }))} picked={name} onPick={pick} />
        <div className="flex flex-wrap gap-2">
          {actions.map(({ label, to, isReady }) => (
            <button key={label} type="button" className={`stage-control ${isReady && to > 0 ? "uv-go" : ""}`} aria-disabled={!isReady || undefined} onClick={() => isReady && setStep(to)}>{label}</button>
          ))}
        </div>
      </div>
      <div aria-hidden className="uv-shelves">
        {shelves(pack, step).map((shelf) => <Rack key={shelf.version} shelf={shelf} />)}
      </div>
      <p aria-hidden className="uv-legend">
        <span><i className="uv-swatch" />이전 버전</span>
        <span><i className="uv-swatch" data-new />새 버전</span>
        <span>선반의 폭은 0.13.17에 두 버전을 깐 크기예요</span>
      </p>
      <p role="status" className="min-h-36 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-24">{explainShelf(pack, step)}</p>
      <ShelfTable />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{SHELF_NOTE}</p>
    </figure>
  );
}
