"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { explainRace, gaps, inCount, type Lane, laneText, lanesAt, LAST_SECOND, RACE_COLUMNS, RACE_NOTE, RACE_SECONDS, raceRows, type Server, type ServerId, SERVERS, VERSUS } from "@/lib/bun-race";
import { RadioChips } from "./radio-chips";

/** 돌려 볼 때 한 초를 보여 주는 시간 */
const STEP_MS = 550;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** 값이 놓일 자리. 이름표는 같은 백분율만큼 되밀어서 줄의 양 끝을 넘지 않는다 */
const at = (percent: number) => ({ "--at": `${percent}%` }) as CSSProperties;
const isNumbered = (second: number) => (RACE_SECONDS as readonly number[]).includes(second);

/** 기록지 한 줄. 밀려 나온 길이가 지금까지 처리한 요청 수이고, 아래 눈금은 지나온 초다 */
function PaperTape({ lane: { id, name, count, share, isAhead, marks } }: { lane: Lane }) {
  return (
    <li data-lane={id} className="bun-lane">
      <span className="bun-lane-name">{name}</span>
      <span className="bun-tag" data-ahead={isAhead || undefined} style={at(share)}>{isAhead && <b>앞섬</b>} {inCount(count)}</span>
      <span aria-hidden className="bun-track"><span className="bun-tape" data-mode={id} style={{ transform: `translateX(${share - 100}%)` }} /></span>
      <span aria-hidden className="bun-marks">
        {marks.map((mark, i) => <span key={i} className="bun-mark" style={at(mark)}>{isNumbered(i + 1) && <b>{i + 1}초</b>}</span>)}
      </span>
    </li>
  );
}

/** 초마다 두 방식의 차이를 꽂은 핀. 위로는 기계어가, 아래로는 JIT이 앞선 만큼이다. 밀대의 초와 나란하다 */
function GapPins({ server, second }: { server: Server; second: number }) {
  const all = gaps(server);
  const up = Math.max(...all);
  const down = Math.max(0, -Math.min(...all));
  const gap = all[second - 1];
  return (
    <div className="bun-gap">
      <p className="bun-gap-title"><span>기계어와 JIT의 차이</span><strong>{gap > 0 ? "기계어가" : "JIT이"} {inCount(Math.abs(gap))} 더</strong></p>
      <p className="text-sm text-on-surface-muted">핀이 위로 서면 기계어가, 아래로 매달리면 JIT이 앞선 초예요.</p>
      <div aria-hidden className="bun-pins" style={{ "--zero": `${(up / (up + down)) * 100}%` } as CSSProperties}>
        {all.map((value, i) => (
          <span key={i} data-gap={i + 1} data-reached={i < second || undefined} data-now={i + 1 === second || undefined} data-jit={value < 0 || undefined} className="bun-pin" style={{ left: `${(i / (LAST_SECOND - 1)) * 100}%`, height: `${(Math.abs(value) / (up + down)) * 100}%` }} />
        ))}
      </div>
    </div>
  );
}

function RaceTable() {
  return (
    <details className="trial-all">
      <summary>1, 5, 10, 15초의 값을 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="세 서버가 처리한 요청 수">
        <table className="bun-table bun-race-table">
          <thead><tr>{RACE_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{raceRows().map(({ key, cells }) => <tr key={key}>{cells.map((cell, i) => <td key={RACE_COLUMNS[i]} data-whole>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

/** 켠 뒤의 시간을 밀어, 먼저 출발한 기계어를 데워진 JIT이 언제 따라잡는지 본다 */
export function CatchUp() {
  const [serverId, setServerId] = useState<ServerId>(SERVERS[0].id);
  const [second, setSecond] = useState(1);
  const [withBytecode, setWithBytecode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const server = SERVERS.find(({ id }) => id === serverId) ?? SERVERS[0];
  const lanes = lanesAt(server, second, withBytecode);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => {
      setSecond(second + 1);
      if (second + 1 >= LAST_SECOND) setIsPlaying(false);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, second]);

  const moveTo = (next: number) => {
    setIsPlaying(false);
    setSecond(next);
  };
  const togglePlay = () => {
    if (isPlaying) return setIsPlaying(false);
    if (window.matchMedia(REDUCED_MOTION).matches) return moveTo(LAST_SECOND);
    if (second === LAST_SECOND) setSecond(1);
    setIsPlaying(true);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="서버를 켠 뒤 JIT이 언제 따라잡는지 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">시간을 밀어 보세요. 먼저 출발한 기계어는 언제 따라잡힐까요?</figcaption>
      <div className="needs-script flex flex-wrap items-end gap-x-8 gap-y-3 px-4 pt-4">
        <RadioChips legend="서버" options={SERVERS.map(({ id, name }) => ({ value: id, name }))} picked={serverId} onPick={setServerId} />
        <label className="bun-check">
          <input type="checkbox" autoComplete="off" checked={withBytecode} onChange={(event) => setWithBytecode(event.target.checked)} />
          <span>JIT 실행 파일에 <span className="whitespace-nowrap font-code text-[0.875em]">--bytecode</span> 붙이기</span>
        </label>
      </div>
      <p className="px-4 pt-5 text-[15px] text-on-surface-variant">{server.name}를 켜고 <strong className="bun-clock">{second}초</strong> 동안 처리한 요청</p>
      <ul className="bun-race">{lanes.map((lane) => <PaperTape key={lane.id} lane={lane} />)}</ul>
      <GapPins server={server} second={second} />
      <div className="bun-slider needs-script">
        <input
          type="range" autoComplete="off" aria-label="켠 뒤 지난 시간" aria-valuetext={`${second}초, ${lanes.map(laneText).join(", ")}`}
          min={1} max={LAST_SECOND} step={1} value={second} onChange={(event) => moveTo(Number(event.target.value))}
        />
        <div aria-hidden className="bun-seconds">{RACE_SECONDS.map((mark) => <span key={mark} style={{ left: `${((mark - 1) / (LAST_SECOND - 1)) * 100}%` }}>{mark}초</span>)}</div>
      </div>
      <div className="needs-script px-4 pb-4"><button type="button" className="stage-control bun-go" onClick={togglePlay}>{isPlaying ? "멈추기" : "15초까지 돌려 보기"}</button></div>
      <p role="status" className="min-h-[5.25rem] border-t border-hairline px-4 py-4 text-[17px] font-semibold leading-[1.6] text-on-surface sm:min-h-[3.75rem]">{explainRace(server, second, withBytecode)}</p>
      <noscript><p className="px-4 pb-4 text-[15px] leading-relaxed text-on-surface-variant">{SERVERS.map(({ id }) => VERSUS[id]).join(" ")}</p></noscript>
      <RaceTable />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{RACE_NOTE}</p>
    </figure>
  );
}
