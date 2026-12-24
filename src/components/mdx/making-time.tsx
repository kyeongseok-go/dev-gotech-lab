"use client";

import { useState } from "react";
import { FILMS, STAGES, minutes, totalMinutes } from "@/lib/shorts-time";

const SCOPES = ["첫 완성까지", "나중에 고친 시간까지"];
/** 막대 전체 폭이 뜻하는 분. 가장 긴 합계(약 73분)보다 조금 길다 */
const SPAN = 75;

const inMinutes = (value: number) => `${Math.round(value)}분`;

/** 두 편을 만든 시간. 렌더를 기다린 시간은 그 편의 장면으로 채운다 */
export function MakingTime() {
  const [hasLater, setHasLater] = useState(false);

  return (
    <figure className="my-8 border border-hairline" aria-label="두 편을 만드는 데 걸린 시간">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        영상 장면으로 채운 칸이 렌더를 기다린 시간이에요
      </figcaption>
      <fieldset className="flex flex-wrap gap-2 px-4 pt-4">
        <legend className="sr-only">어디까지 셀까요?</legend>
        {SCOPES.map((scope, i) => (
          <label key={scope} className="pick-chip">
            <input type="radio" autoComplete="off" name="making-scope" className="sr-only" checked={hasLater === (i === 1)} onChange={() => setHasLater(i === 1)} />
            {scope}
          </label>
        ))}
      </fieldset>

      <div aria-hidden className="px-4 pb-5">
        {FILMS.map((film) => (
          <div key={film.name} className="mt-5">
            <p className="flex items-baseline justify-between text-[15px] font-semibold text-on-surface">
              {film.name} 편
              <span className="tabular">약 {inMinutes(totalMinutes(film, hasLater))}</span>
            </p>
            <div className="making-bar">
              {STAGES.map(({ id }) => (
                <span
                  key={id} data-stage={id}
                  style={{
                    width: `${(minutes(film, id, hasLater) / SPAN) * 100}%`,
                    backgroundImage: id === "render" ? `url(${film.strip})` : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <table className="making-table">
        <thead>
          <tr>
            <th scope="col">하는 일</th>
            {FILMS.map(({ name }) => <th key={name} scope="col">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {STAGES.map(({ id, label }) => (
            <tr key={id}>
              <th scope="row"><span aria-hidden className="making-key" data-stage={id} />{label}</th>
              {FILMS.map((film) => <td key={film.name}>{inMinutes(minutes(film, id, hasLater))}</td>)}
            </tr>
          ))}
          <tr>
            <th scope="row">합계</th>
            {FILMS.map((film) => <td key={film.name}>약 {inMinutes(totalMinutes(film, hasLater))}</td>)}
          </tr>
        </tbody>
      </table>
      <p aria-live="polite" className="border-t border-hairline px-4 py-3 text-[15px] leading-relaxed text-on-surface">
        {hasLater
          ? "완성 뒤에 두 번 더 고친 것은 HyperFrames 편뿐이에요. Cinetic 편에는 추가 요청이 없었어요."
          : "Cinetic 편은 전체 렌더를 2번, HyperFrames 편은 3번 한 뒤에 첫 완성본이 나왔어요."}
      </p>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        파일이 저장된 시각으로 되짚은 어림값이고, 쉬거나 다른 렌더를 기다린 시간은 뺐어요. 작업자와 컴퓨터 부하, 렌더 설정이 서로 달라서 도구의 빠르기를 잰 시험은 아니에요.
      </p>
    </figure>
  );
}
