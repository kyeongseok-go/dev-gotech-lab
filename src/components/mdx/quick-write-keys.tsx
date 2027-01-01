"use client";

import { useState } from "react";
import { clashOf, comboOf, COMPUTERS, JOBS, KEYS_NOTE, type Computer, type Job, type KeyCap } from "@/lib/quick-write";

function Cap({ cap, job, computer }: { cap: KeyCap; job: Job; computer: Computer }) {
  return (
    <span className="qw-key" data-key={cap.id} data-down={job.keys[computer.id].includes(cap.id) || undefined}>
      {cap.name}
      {cap.korean && <span className="qw-key-korean">{cap.korean}</span>}
    </span>
  );
}

function Answer({ job, computer }: { job: Job; computer: Computer }) {
  const clash = clashOf(job, computer);
  return (
    <>
      <p className="font-semibold">{comboOf(job, computer)}</p>
      <p className="mt-1">{job.then}</p>
      <p className="mt-1">{job.result}</p>
      {clash && <p className="mt-2 text-sm text-on-surface-muted">{clash}</p>}
    </>
  );
}

/** 컴퓨터와 할 일을 고르면 눌러야 할 키가 내려간다. 모든 답을 보이지 않게 겹쳐 두어 골라도 아래 글이 밀리지 않는다 */
export function QuickWriteKeys() {
  const [computer, setComputer] = useState<Computer>(COMPUTERS[0]);
  const [job, setJob] = useState<Job>(JOBS[0]);

  return (
    <figure className="my-8 border border-hairline" aria-label="빠른 쓰기에서 누를 키 찾기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        내 컴퓨터와 하고 싶은 일을 골라 보세요. 어느 키를 누를까요?
      </figcaption>

      <div className="grid gap-3 px-4 py-4">
        <fieldset>
          <legend className="sr-only">컴퓨터 고르기</legend>
          <div className="flex flex-wrap gap-2">
            {COMPUTERS.map((item) => (
              <label key={item.id} className="pick-chip">
                <input type="radio" autoComplete="off" name="qw-computer" className="sr-only" checked={computer.id === item.id} onChange={() => setComputer(item)} />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="sr-only">할 일 고르기</legend>
          <div className="flex flex-wrap gap-2">
            {JOBS.map((item) => (
              <label key={item.id} className="pick-chip">
                <input type="radio" autoComplete="off" name="qw-job" className="sr-only" checked={job.id === item.id} onChange={() => setJob(item)} />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div aria-hidden className="qw-board">
        <span className="qw-row">
          <span className="qw-key qw-plain qw-wide" />
          <Cap cap={{ id: "shift", name: "Shift" }} job={job} computer={computer} />
        </span>
        <span className="qw-row">
          <span className="qw-key qw-plain qw-space">스페이스 바</span>
          {computer.bottom.map((cap) => <Cap key={cap.id} cap={cap} job={job} computer={computer} />)}
        </span>
      </div>

      <div className="qw-stack border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface">
        {COMPUTERS.flatMap((c) => JOBS.map((j) => (
          <div key={`${c.id}-${j.id}`} aria-hidden className="qw-ghost"><Answer job={j} computer={c} /></div>
        )))}
        <div aria-live="polite" className="qw-live"><Answer job={job} computer={computer} /></div>
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{KEYS_NOTE}</p>
    </figure>
  );
}
