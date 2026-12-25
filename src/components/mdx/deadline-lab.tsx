"use client";

import { useId, useState } from "react";
import { type Job, MANY_JOBS, REPLY_AFTER, schedule, SPAN } from "@/lib/nomodem";

const FIRST_WORK = 2.5;
const MODES = [{ name: "부탁 하나만", count: 1 }, { name: "1ms마다 하나씩", count: MANY_JOBS }];
const slots = Array.from({ length: SPAN }, (_, n) => n);
const at = (ms: number) => `${(ms / SPAN) * 100}%`;
/** 재생할 때 시간표의 시각에 맞춰 나타나게 한다 */
const timed = (from: number, length = 0) => ({ "--at": from, "--for": length }) as React.CSSProperties;

/** 부탁 하나: 주홍 칸에서 받아 검은 막대만큼 계산하고, 테두리 칸에서 답한다 */
function JobRow({ job: { askedAt, startsAt, endsAt, replyAt, isOnTime } }: { job: Job }) {
  // 시간표 밖으로 나가는 계산은 끝에서 자른다
  const end = Math.min(endsAt, SPAN);
  return (
    <div className="deadline-row">
      <span className="deadline-ask" style={{ left: at(askedAt), width: at(1), ...timed(askedAt) }} />
      {startsAt < SPAN && <span className="deadline-work" style={{ left: at(startsAt), width: at(end - startsAt), ...timed(startsAt, end - startsAt) }} />}
      <span className="deadline-reply" data-missed={!isOnTime || undefined} style={{ left: at(replyAt), width: at(1), ...timed(replyAt) }}>
        {isOnTime ? "답" : "✕"}
      </span>
    </div>
  );
}

function Verdict({ jobs, work }: { jobs: readonly Job[]; work: number }) {
  const onTime = jobs.filter(({ isOnTime }) => isOnTime).length;
  if (jobs.length === 1) {
    const spare = REPLY_AFTER - work;
    if (spare < 0) return <><strong className="block text-lg text-do-primary">답할 칸을 놓쳤어요</strong>계산에 {work}ms가 걸렸는데 약속한 칸은 4ms 뒤였어요. 답을 다 만들었어도 보낼 자리가 지나갔어요.</>;
    return (
      <>
        <strong className="block text-lg text-on-surface">제때 답했어요</strong>
        {spare === 0 ? "딱 맞춰 끝났어요. 조금만 늦어도 놓쳐요." : `${work}ms에 끝나서 ${spare}ms 기다렸다가 보내요. 일찍 끝났다고 먼저 보낼 수는 없어요.`}
      </>
    );
  }
  return (
    <>
      <strong className={`block text-lg ${onTime < jobs.length ? "text-do-primary" : "text-on-surface"}`}>
        {onTime < jobs.length ? `${jobs.length}개 가운데 ${onTime}개만 제때 답했어요` : `${jobs.length}개 모두 제때 답했어요`}
      </strong>
      {work <= 1
        ? "하나를 1ms 안에 끝내면 아무리 이어져도 밀리지 않아요."
        : onTime === jobs.length
          ? "아직은 버티지만 일이 조금씩 밀리고 있어요. 부탁이 더 이어지면 늦어요."
          : work <= REPLY_AFTER ? "하나만 보면 4ms 안에 끝나는데, 앞의 일이 밀려서 뒤쪽부터 늦어요." : "하나만 와도 늦는데, 뒤로 갈수록 더 밀려요."}
    </>
  );
}

/** 부탁을 받고 정확히 네 칸 뒤에 답해야 하는 시간표. 계산 시간을 바꿔 보며 언제 놓치는지 본다 */
export function DeadlineLab() {
  const group = useId();
  const slider = useId();
  const [work, setWork] = useState(FIRST_WORK);
  const [mode, setMode] = useState(0);
  // 0 이면 다 그려진 상태. 재생을 누를 때마다 늘어나 처음부터 다시 움직인다
  const [run, setRun] = useState(0);
  const jobs = schedule(work, MODES[mode].count);

  const change = (update: () => void) => {
    setRun(0);
    update();
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="부탁을 받고 4ms 뒤에 답하는 시간표">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        기지국이 부탁하면 네 칸 뒤에 답해야 해요. 계산 시간을 늘려 보세요
      </figcaption>
      <div className="needs-script grid items-end gap-x-6 gap-y-3 border-b border-hairline px-4 py-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor={slider} className="flex items-baseline justify-between gap-3 text-[15px] text-on-surface-variant">
            계산에 걸리는 시간 <span aria-hidden className="font-code tabular text-on-surface">{work}ms</span>
          </label>
          <input id={slider} type="range" autoComplete="off" aria-label="계산에 걸리는 시간" aria-valuetext={`${work}ms`} min={0.5} max={6} step={0.5} value={work}
            onChange={(e) => change(() => setWork(Number(e.target.value)))} className="h-11 w-full cursor-pointer accent-[var(--do-primary)]" />
        </div>
        <button type="button" className="stage-control motion-only justify-self-start" aria-label="시간표 재생" onClick={() => setRun((n) => n + 1)}>재생</button>
        <fieldset className="flex flex-wrap gap-2 sm:col-span-2">
          <legend className="sr-only">부탁이 얼마나 자주 오는지 고르기</legend>
          {MODES.map(({ name }, i) => (
            <label key={name} className="pick-chip">
              <input type="radio" autoComplete="off" name={`${group}-mode`} className="sr-only" checked={mode === i} onChange={() => change(() => setMode(i))} />
              {name}
            </label>
          ))}
        </fieldset>
      </div>
      <div aria-hidden className="px-4 pb-4 pt-3">
        <div className="deadline-ruler">{slots.map((n) => <span key={n}>{n}</span>)}</div>
        <div key={run} className="deadline-board" data-playing={run > 0 || undefined}>
          {jobs.map((job) => <JobRow key={job.askedAt} job={job} />)}
          <span className="deadline-now" />
        </div>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-on-surface-variant">
          <span className="deadline-key" data-kind="ask">부탁받은 칸</span>
          <span className="deadline-key" data-kind="work">계산</span>
          <span className="deadline-key" data-kind="reply">답할 칸</span>
        </p>
      </div>
      <p role="status" className="min-h-24 border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
        <Verdict jobs={jobs} work={work} />
      </p>
      <noscript>
        <p className="px-4 pb-4 text-[15px] leading-relaxed text-on-surface-variant">
          계산이 4ms를 넘기면 답할 칸은 이미 지나가요. 부탁이 1ms마다 이어지면 하나를 1ms 안에 끝내야 밀리지 않아요.
        </p>
      </noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        한 칸이 1ms예요. 일꾼 하나가 온 순서대로 처리한다고 치고 계산한 그림이고, 칩에서 잰 값이 아니에요. 실제로는 부탁을 받아 읽는 시간이 들고 거리만큼 조금 일찍 보내야 해서, 계산에 쓸 시간은 4ms보다 짧아요.
      </p>
    </figure>
  );
}
