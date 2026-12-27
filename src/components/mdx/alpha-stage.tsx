"use client";

import { type CSSProperties, useState } from "react";
import { BARED_ALT, explainSpot, MAX_ALPHA, SAMPLE, SAMPLE_NOTE, SEEN_ALT, type Spot, SPOT_COLUMNS, spotRow, SPOTS } from "@/lib/png-sample";
import { RadioChips } from "./radio-chips";

const placeOf = ({ x, y }: Spot) => ({ left: `${(x / SAMPLE.width) * 100}%`, top: `${(y / SAMPLE.height) * 100}%` }) as CSSProperties;
const picture = { width: SAMPLE.width, height: SAMPLE.height, decoding: "async" as const };

function SpotTable() {
  return (
    <details className="trial-all">
      <summary>짚은 세 곳의 값을 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="파일에 적힌 세 점의 값">
        <table>
          <thead><tr>{SPOT_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{SPOTS.map((spot) => <tr key={spot.id}>{spotRow(spot).map((cell, i) => <td key={SPOT_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

/** 같은 파일을 둘 놓고 한쪽의 알파만 올린다. 처음에는 끝까지 올린 완성 상태다 */
export function AlphaStage() {
  const [alpha, setAlpha] = useState(MAX_ALPHA);
  const [spotId, setSpotId] = useState(SPOTS[0].id);
  const spot = SPOTS.find(({ id }) => id === spotId) ?? SPOTS[0];
  const numbers = [...spot.rgb, alpha];

  return (
    <figure className="my-8 border border-hairline" aria-label="알파만 올려 숨은 배경 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">두 그림은 같은 PNG 파일이에요. 오른쪽은 알파만 올렸어요.</figcaption>
      <div className="alpha-pair">
        <div>
          <p>눈에 보이는 그림</p>
          <div className="png-board">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SAMPLE.seen} alt={SEEN_ALT} {...picture} />
            <span aria-hidden className="alpha-mark" style={placeOf(spot)} />
          </div>
        </div>
        <div>
          <p>알파만 올린 그림</p>
          <div className="png-board">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SAMPLE.bared} alt={BARED_ALT} className="alpha-bared" style={{ opacity: alpha / MAX_ALPHA }} {...picture} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SAMPLE.seen} alt="" className="alpha-over" {...picture} />
            <span aria-hidden className="alpha-mark" style={placeOf(spot)} />
          </div>
        </div>
      </div>
      <div className="needs-script grid gap-4 px-4 pt-4">
        <label className="grid gap-1 text-[15px] text-on-surface-variant">
          투명한 점의 알파
          <input type="range" autoComplete="off" className="alpha-slider" min={0} max={MAX_ALPHA} step={1} value={alpha} aria-valuetext={`알파 ${alpha}, ${alpha === 0 ? "배경이 안 보임" : alpha === MAX_ALPHA ? "배경이 다 보임" : "배경이 비침"}`} onChange={(event) => setAlpha(Number(event.target.value))} />
        </label>
        <RadioChips legend="점 하나 짚어 보기" options={SPOTS.map(({ id, name }) => ({ value: id, name }))} picked={spotId} onPick={setSpotId} />
      </div>
      <div aria-hidden className="alpha-numbers">
        <span className="alpha-swatch" style={{ background: `rgb(${spot.rgb.join(" ")})` }} />
        {numbers.map((value, i) => <span key={SPOT_COLUMNS[i + 1]} data-alpha={i === 3 || undefined}><small>{SPOT_COLUMNS[i + 1]}</small>{value}</span>)}
      </div>
      <p role="status" className="png-words">{explainSpot(spot, alpha)}</p>
      <SpotTable />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{SAMPLE_NOTE}</p>
    </figure>
  );
}
