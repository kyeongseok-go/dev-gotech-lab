"use client";

import { useId, useState } from "react";
import { BOARD_SUMMARY, FILES, KINDS, MIXES, mixName, OUTCOMES, rulerOf, type Trial, trialName, TRIALS, type UnitFile, UNITS_NOTE } from "@/lib/ts-mapper-units";
import { cut } from "@/lib/ts-mapper-path";

const FIRST_PICK = "comment-says16-atom";
const KEY_LENGTH = "submit".length;

/** 열두 가지 결과판. 칸이 곧 단추라서 영어 줄만 모두 맞은 것이 한눈에 보인다 */
function Board({ picked, onPick }: { picked: string; onPick: (key: string) => void }) {
  const group = useId();
  return (
    <fieldset className="tsm-board">
      <legend className="sr-only">파일과 착각한 단위, 짝의 종류</legend>
      <div aria-hidden className="tsm-heads">
        {MIXES.map((mix) => <span key={mix.id} className="tsm-mix"><b>{mix.says}</b>이라 말하고<br /><b>{mix.counts}</b>{mix.id === "says16" ? "로" : "으로"} 셈</span>)}
        {MIXES.flatMap((mix) => KINDS.map((kind) => <span key={`${mix.id}-${kind}`} className="tsm-kind">{kind}</span>))}
      </div>
      {FILES.map((file) => (
        <div key={file.id} className="tsm-row">
          <p aria-hidden className="tsm-file">{file.name}</p>
          {TRIALS.filter((trial) => trial.file.id === file.id).map((trial) => (
            <label key={trial.key} className="tsm-cell" data-outcome={trial.outcome}>
              <input type="radio" autoComplete="off" name={group} value={trial.key} className="sr-only" aria-label={trialName(trial)} checked={picked === trial.key} onChange={() => onPick(trial.key)} />
              <span aria-hidden>{OUTCOMES[trial.outcome]}</span>
            </label>
          ))}
        </div>
      ))}
    </fieldset>
  );
}

const Ticks = ({ count, unit }: { count: number; unit: "utf8" | "utf16" }) => <span className="tsm-ticks" data-unit={unit}>{Array.from({ length: count }, (_, i) => <i key={i} />)}</span>;

/** 첫 줄의 글자마다 두 단위로 몇 칸인지 찍은 자 */
function Ruler({ file }: { file: UnitFile }) {
  const { chars, utf8, utf16 } = rulerOf(file.firstLine);
  return (
    <div className="tsm-ruler">
      <p className="tsm-ruler-title">이 파일의 첫 줄은 몇 칸일까요?</p>
      <div aria-hidden className="tsm-chars">
        {chars.map(({ char, bytes }, i) => (
          <span key={i} className="tsm-char" data-wide={bytes > 1 || undefined}><b>{char}</b><Ticks unit="utf8" count={bytes} /><Ticks unit="utf16" count={char.length} /></span>
        ))}
      </div>
      <p className="tsm-totals">
        <span><i aria-hidden className="tsm-key" data-unit="utf8" />UTF-8로 <strong>{utf8}칸</strong></span>
        <span><i aria-hidden className="tsm-key" data-unit="utf16" />UTF-16으로 <strong>{utf16}칸</strong></span>
        <span>{utf8 === utf16 ? "차이 없음" : `${utf8 - utf16}칸 차이`}</span>
      </p>
    </div>
  );
}

function Pointed({ file: { line }, column }: Trial) {
  if (column === null) return <p className="tsm-pointed" data-refused>짚어 준 줄이 없어요</p>;
  const [before, marked, after] = cut(line.text, { line: line.number, column }, KEY_LENGTH);
  return <p className="tsm-pointed"><span>{line.number}행</span><code>{before}<mark>{marked}</mark>{after}</code></p>;
}

/** 파일과 착각한 단위를 고르면, 버그가 드러나는지 거절되는지 조용히 틀리는지 보여 준다 */
export function UnitBoard() {
  const [key, setKey] = useState(FIRST_PICK);
  const trial = TRIALS.find((one) => one.key === key) ?? TRIALS[0];
  return (
    <figure className="my-8 border border-hairline" aria-label="글자 세는 단위를 착각했을 때의 열두 가지 결과">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">칸을 눌러 보세요. 같은 버그인데 어떤 파일에서 들킬까요?</figcaption>
      <Board picked={key} onPick={setKey} />
      <Ruler file={trial.file} />
      <p className="tsm-now"><span>{trial.file.name},</span> <span>{mixName(trial.mix)},</span> <span>{trial.kind}</span></p>
      <Pointed {...trial} />
      <pre className="tsm-output" tabIndex={0} role="region" aria-label="tsc 출력"><code>{trial.output}</code></pre>
      <p role="status" className="min-h-[7rem] border-t border-hairline px-4 py-4 text-base leading-[1.7] text-on-surface sm:min-h-[5.25rem]">{trial.explain}</p>
      <noscript><p className="px-4 pb-4 text-[15px] leading-relaxed text-on-surface-variant">{BOARD_SUMMARY}</p></noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{UNITS_NOTE} 짚은 자리는 첫 오류만 적었고, 파일 경로는 줄였어요.</p>
    </figure>
  );
}
