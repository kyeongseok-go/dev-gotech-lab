"use client";

import { type ReactNode, useState } from "react";
import { cut, FOUND, inWords, ORIGINAL, type Path, PATH_NOTE, type PathId, PATHS, type Spot, type Thread, threadsOf, TRUE_SPOT, VIRTUAL } from "@/lib/ts-mapper-path";
import { RadioChips } from "./radio-chips";

const ROWS = ORIGINAL.split("\n").length;
const LOGO = { width: 24, height: 24 };

interface SheetProps {
  id: "original" | "virtual";
  title: ReactNode;
  label: string;
  text: string;
  spot: Spot;
  length: number;
  /** 밑줄 대신 줄 전체를 표시한다 */
  isWholeLine?: boolean;
}

/** 줄 번호가 붙은 코드 한 장. 짚은 글자에 주홍 밑줄을 긋는다 */
function Sheet({ id, title, label, text, spot, length, isWholeLine }: SheetProps) {
  return (
    <div data-sheet={id} className="tsm-sheet">
      <p className="tsm-title">{title}</p>
      <div className="tsm-scroll" tabIndex={0} role="region" aria-label={label}>
        <ol className="tsm-lines">
          {text.split("\n").map((line, i) => {
            const isHere = i + 1 === spot.line;
            const [before, marked, after] = isHere && length > 0 ? cut(line, spot, length) : [line, "", ""];
            return (
              <li key={i} data-here={isHere && (length > 0 || isWholeLine) ? "" : undefined} data-true={id === "original" && i + 1 === TRUE_SPOT.line ? "" : undefined}>
                <code>{before}{marked && <mark>{marked}</mark>}{after}</code>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

const middle = (line: number) => line - 0.5;

/** 두 장 사이의 실. 돌아갈 곳이 없으면 가운데서 끊긴다. 넓은 화면에서만 보인다 */
function Threads({ threads }: { threads: readonly Thread[] }) {
  return (
    <svg aria-hidden className="tsm-threads" viewBox={`0 0 100 ${ROWS}`} preserveAspectRatio="none">
      {[...threads].sort((a, b) => Number(a.isMain) - Number(b.isMain)).map(({ from, to, isMain }) => {
        const [y, end] = [middle(from), to === null ? null : middle(to)];
        return <path key={from} data-main={isMain || undefined} data-cut={end === null || undefined} d={end === null ? `M100 ${y}H58` : `M100 ${y}C60 ${y} 40 ${end} 0 ${end}`} />;
      })}
    </svg>
  );
}

function Plates({ path }: { path: Path }) {
  const isRefused = path.id === "verbatim";
  return (
    <p className="tsm-plates">
      <span className="tsm-plate" data-off={path.id === "matched" ? undefined : ""}><small>tsc가 적은 자리</small><b>{isRefused ? "거절" : inWords(path.reported)}</b></span>
      <span aria-hidden className="tsm-arrow">←</span>
      <span className="tsm-plate"><small>가상 코드의 자리</small><b>{inWords(FOUND)}</b></span>
    </p>
  );
}

/** 위치 짝을 고르면 가상 코드에서 찾은 오류가 원본의 어느 줄로 돌아가는지 보여 준다 */
export function ErrorPath() {
  const [pathId, setPathId] = useState<PathId>("matched");
  const path = PATHS.find(({ id }) => id === pathId) ?? PATHS[0];

  return (
    <figure className="my-8 border border-hairline" aria-label="위치 짝에 따라 오류가 돌아가는 줄 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">위치 짝을 바꿔 보세요. 원본 10행의 잘못은 몇 행으로 나올까요?</figcaption>
      <div className="needs-script px-4 pt-4"><RadioChips legend="매퍼가 건넨 위치 짝" options={PATHS.map(({ id, name }) => ({ value: id, name }))} picked={pathId} onPick={setPathId} /></div>
      <div key={path.id} className="tsm-desk">
        <Sheet id="original" title="내가 쓴 messages.toml" label="원본 messages.toml" text={ORIGINAL} spot={path.reported} length={path.length} isWholeLine={path.id === "none"} />
        <Threads threads={threadsOf(path.id)} />
        <Sheet
          id="virtual" label="매퍼가 만든 가상 코드" text={VIRTUAL} spot={FOUND} length={6}
          title={<>
            {/* 공식 디자인 묶음의 원본. 크기만 줄이고 모양과 색은 바꾸지 않는다 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/blog/ts-mapper/ts-logo-128.svg" alt="TypeScript 로고" {...LOGO} />
            TypeScript가 보는 가상 코드
          </>}
        />
      </div>
      <p className="tsm-legend"><span><i aria-hidden data-mark="here" />tsc가 짚은 자리</span><span><i aria-hidden data-mark="true" />고쳐야 할 진짜 자리</span></p>
      <Plates path={path} />
      <pre className="tsm-output" tabIndex={0} role="region" aria-label="tsc 출력"><code>{path.output}</code></pre>
      <p role="status" className="min-h-[7rem] border-t border-hairline px-4 py-4 text-base leading-[1.7] text-on-surface sm:min-h-[5.25rem]">{path.explain}</p>
      <noscript><ul className="tsm-all">{PATHS.slice(1).map(({ id, name, explain }) => <li key={id}><strong>{name}</strong>: {explain}</li>)}</ul></noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{PATH_NOTE} 로고는 <a className="prose-link" href="https://www.typescriptlang.org/branding/" target="_blank" rel="noopener noreferrer">TypeScript 공식 디자인 묶음</a>의 원본이고 Microsoft의 것이에요. 이 글은 제휴나 협찬과 무관해요.</p>
    </figure>
  );
}
