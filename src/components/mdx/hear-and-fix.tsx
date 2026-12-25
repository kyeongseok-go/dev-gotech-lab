"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { explainFix, explainHeard, FIX_COLUMNS, fixesOf, fixRows, inSeconds, nextFix, type Take, TAKES, textAt, viewAt } from "@/lib/asr-live";
import { LIVE_NOTE, VOICE_CREDIT } from "@/lib/asr-takes";
import { RadioChips } from "./radio-chips";

/** 밀대 한 칸(초) */
const SLIDER_STEP = 0.1;
/** 소리를 틀 때 화면을 새로 쓰는 간격(초). 기록도 40ms 간격이다 */
const TICK_SECONDS = 0.04;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const at = (time: number, take: Take) => ({ "--at": `${(time / take.seconds) * 100}%` }) as CSSProperties;

/** 들은 소리의 물결. 들은 만큼만 잉크가 묻고, 고친 순간마다 주홍 깃발이 선다 */
function SoundStrip({ take, time, onMove }: { take: Take; time: number; onMove: (time: number) => void }) {
  const bars = [...take.wave].map(Number);
  return (
    <div className="ear-strip">
      <div aria-hidden className="ear-flags">
        {fixesOf(take).map((fix) => <span key={fix.at} className="ear-flag" data-passed={fix.at <= time || undefined} style={at(fix.at, take)} />)}
      </div>
      <svg aria-hidden className="ear-wave" viewBox={`0 0 ${bars.length} 20`} preserveAspectRatio="none">
        {bars.map((height, i) => <rect key={i} data-heard={((i + 0.5) / bars.length) * take.seconds <= time || undefined} x={i + 0.2} width={0.6} y={10 - height - 0.5} height={height * 2 + 1} />)}
      </svg>
      <input
        type="range" autoComplete="off" className="needs-script" aria-label="들은 시간" aria-valuetext={`${inSeconds(time)}, 화면 글자: ${textAt(take, time) || "아직 없음"}`}
        min={0} max={Math.ceil(take.seconds / SLIDER_STEP)} step={1} value={Math.round(time / SLIDER_STEP)} onChange={(event) => onMove(Math.min(take.seconds, Number((Number(event.target.value) * SLIDER_STEP).toFixed(1))))}
      />
      <p aria-hidden className="ear-scale"><span>0초</span><span>{inSeconds(take.seconds)}</span></p>
    </div>
  );
}

/** 받아쓴 종이. 고친 자리는 지운 글자에 줄을 긋고 그 뒤에 새 글자를 쓴다 */
function Paper({ take, time }: { take: Take; time: number }) {
  const { kept, erased, written, rest } = viewAt(take, time);
  return (
    <p className="ear-paper" data-paper>
      {kept} {erased && <><del>{erased}</del> {written && <><ins key={erased}>{written}</ins> </>}</>}{rest}
      <span aria-hidden className="ear-caret" />
    </p>
  );
}

function FixTable() {
  return (
    <details className="trial-all">
      <summary>고친 순간을 모두 표로 보기</summary>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="문장마다 고친 순간">
        {TAKES.map((take) => (
          <table key={take.id} className="ear-table">
            <caption>{take.name}. 읽은 문장: {take.truth}</caption>
            <thead><tr>{FIX_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>{fixRows(take).map((cells) => <tr key={cells[0]}>{cells.map((cell, i) => <td key={FIX_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
          </table>
        ))}
      </div>
    </details>
  );
}

/** 소리가 들어오는 만큼 글자가 나타나고, 뒤 소리를 듣고 앞 글자를 고치는 순간을 본다 */
export function HearAndFix() {
  const [takeId, setTakeId] = useState(TAKES[0].id);
  const take = TAKES.find(({ id }) => id === takeId) ?? TAKES[0];
  const [time, setTime] = useState(fixesOf(take)[0].at);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  /** 방금 소리를 들었으면 고친 자리뿐 아니라 들은 데까지의 글자도 알린다 */
  const [hasHeard, setHasHeard] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    // 움직임을 줄인 화면에서는 다 쓴 글자를 두고 소리만 튼다
    if (!isPlaying || window.matchMedia(REDUCED_MOTION).matches) return;
    const follow = () => {
      const now = audio.current?.currentTime ?? 0;
      setTime(Math.min(take.seconds, Math.floor(now / TICK_SECONDS) * TICK_SECONDS));
      frame = requestAnimationFrame(follow);
    };
    let frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, take]);

  const stop = () => {
    audio.current?.pause();
    setIsPlaying(false);
  };
  const moveTo = (next: number) => {
    stop();
    setHasFailed(false);
    setHasHeard(false);
    setTime(next);
  };
  const pick = (id: string) => {
    const next = TAKES.find((one) => one.id === id) ?? TAKES[0];
    moveTo(fixesOf(next)[0].at);
    setTakeId(id);
  };
  const finish = () => {
    setIsPlaying(false);
    setTime(take.seconds);
  };
  const togglePlay = async () => {
    const player = audio.current;
    if (!player) return;
    if (!player.paused) return stop();
    player.currentTime = 0;
    setHasFailed(false);
    setHasHeard(true);
    setIsPlaying(true);
    setTime(window.matchMedia(REDUCED_MOTION).matches ? take.seconds : 0);
    try {
      await player.play();
    } catch (error) {
      // 틀자마자 멈추면 브라우저가 AbortError 를 낸다. 실패가 아니다
      if (error instanceof DOMException && error.name === "AbortError") return;
      setHasFailed(true);
      finish();
    }
  };
  const shown = hasFailed ? "소리를 틀지 못했어요. 물결을 끌면 글자는 그대로 볼 수 있어요." : explainFix(take, time);
  const spoken = hasHeard && !hasFailed ? explainHeard(take, time) : shown;

  return (
    <figure className="my-8 border border-hairline" aria-label="소리를 들으며 글자를 고치는 순간 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">물결을 끌어 보세요. 소리를 더 들으면 앞에 쓴 글자가 바뀌어요.</figcaption>
      <div className="needs-script px-4 pt-4"><RadioChips legend="사람이 읽은 문장" options={TAKES.map(({ id, name }) => ({ value: id, name }))} picked={takeId} onPick={pick} /></div>
      <p className="px-4 pt-5 text-[15px] text-on-surface-variant">소리를 <strong className="ear-clock">{inSeconds(time)}</strong> 들었을 때 화면의 글자</p>
      <Paper take={take} time={time} />
      <SoundStrip take={take} time={time} onMove={moveTo} />
      <div className="needs-script flex flex-wrap gap-2 px-4 pb-4">
        <button type="button" className="stage-control ear-go" onClick={togglePlay}>{isPlaying ? "멈추기" : "소리와 함께 보기"}</button>
        <button type="button" className="stage-control" onClick={() => moveTo(nextFix(take, time).at)}>다음에 고친 순간</button>
        <audio ref={audio} src={take.audio} preload="none" onEnded={finish} />
      </div>
      {/* 소리를 트는 동안에는 알림 자리를 비워, 화면 읽기 프로그램의 말이 들려주는 소리와 겹치지 않게 한다 */}
      <p className="ear-status">
        <span aria-hidden>{shown}</span>
        <span role="status" className="sr-only">{isPlaying ? "" : spoken}</span>
      </p>
      <FixTable />
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{LIVE_NOTE} 음성: <a href={VOICE_CREDIT.href} className="underline underline-offset-2">{VOICE_CREDIT.name}</a>, <a href={VOICE_CREDIT.licenseHref} className="underline underline-offset-2">{VOICE_CREDIT.license}</a>. {VOICE_CREDIT.change}</p>
    </figure>
  );
}
