import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { LaptopData } from "@/lib/home-laptop";

interface PanelProps { index: number; title: ReactNode; lead: ReactNode; still?: ReactNode; children: ReactNode }
/** 층 하나의 설명. 정지 그림으로 읽을 때는 오른쪽에 그 층의 그림이 붙는다 */
function Panel({ index, title, lead, still, children }: PanelProps) {
  return (
    <section className="lap-panel" id={`lap-${index}`} data-layer={index} aria-labelledby={`lap-${index}-title`}>
      <div>
        <h2 id={`lap-${index}-title`} tabIndex={-1}>{title}</h2>
        <p className="lap-lead">{lead}</p>
        {children}
      </div>
      {still ?? <LayerStill name={String(index)} />}
    </section>
  );
}
/** 정지 그림 크기(px). scripts/laptop-stills.mjs 가 이 크기로 만든다 */
const LAYER_STILL = { width: 1000, height: 800 } as const;
const LayerStill = ({ name }: { name: string }) => (
  <Image className="lap-still" src={`/images/laptop/layer-${name}.webp`} alt="" {...LAYER_STILL} unoptimized loading="lazy" />
);

interface KeysProps { label: string; names: readonly string[]; chosen: number | null; onPick: (i: number) => void; kind?: "big" | "tall" }
const Keys = ({ label, names, chosen, onPick, kind }: KeysProps) => (
  <div className="lap-keys" data-kind={kind} role="group" aria-label={label}>
    {names.map((name, i) => (
      <button key={name} type="button" aria-pressed={i === chosen} onClick={() => onPick(i)}>{name}</button>
    ))}
  </div>
);

interface PickProps { data: LaptopData; chosen: number; onPick: (i: number) => void }

export function NewsPanel({ data: { cards }, chosen, onPick }: PickProps) {
  const card = cards[chosen];
  const art = card.image && <Image key={card.id} className="lap-still" data-card src={card.image} alt={card.alt} width={800} height={800} unoptimized loading="lazy" />;
  return (
    <Panel index={0} title={<>오늘 AI에 <br />무슨 일이 있었나요?</>} lead="하루 한 장, 한국어 요점과 원문 링크로 정리합니다." still={art || <span className="lap-still" />}>
      <Keys label="날짜 고르기" names={cards.map((c) => c.day)} chosen={chosen} onPick={onPick} />
      <div className="lap-out" aria-live="polite">
        <strong>{card.title}</strong>
        <p>{card.why}</p>
      </div>
      <Link className="lap-btn" href={`/card-news/${card.id}`}>이 소식 1분에 읽기</Link>
    </Panel>
  );
}

export function JobPanel({ data: { jobs }, chosen, onPick }: PickProps) {
  const job = jobs[chosen];
  return (
    <Panel index={1} title={<>이 일, 어떤 도구에 <br />맡길까요?</>} lead={<>하려는 일을 눌러 보세요. <span className="lap-live-only">노트북 자판을 눌러도 됩니다.</span></>}>
      <Keys label="하려는 일 고르기" names={jobs.map((j) => j.key)} chosen={chosen} onPick={onPick} />
      <ul className="lap-picks" aria-live="polite">
        {job.picks.map((p) => (
          <li key={p.situation}><span>{p.situation}</span><strong>{p.tool}</strong><em>{p.price}</em></li>
        ))}
      </ul>
      <Link className="lap-btn" href={job.href}>{`${job.key} 도구 ${job.count}개 모두 견주기`}</Link>
    </Panel>
  );
}

export function QuizPanel({ data: { quiz }, guess, onGuess }: { data: LaptopData; guess: number | null; onGuess: (i: number) => void }) {
  const isRight = guess !== null && quiz.choices[guess] === quiz.helped;
  return (
    <Panel index={2} title={<>스킬을 깔면 <br />정말 나아질까요?</>} lead={`코딩 에이전트의 공개 스킬 ${quiz.total}개를 시험한 연구가 있습니다. 뚜렷하게 도움이 된 스킬은 몇 개였을까요?`}>
      <Keys kind="big" label="몇 개였을지 고르기" names={quiz.choices.map((n) => `${n}개`)} chosen={guess} onPick={onGuess} />
      <div className="lap-out" aria-live="polite" data-hidden={guess === null || undefined}>
        {guess !== null && (
          <>
            <strong>{isRight ? "맞혔습니다." : "생각보다 훨씬 적습니다."} {quiz.total}개 중 {quiz.helped}개.</strong>
            <p>
              {quiz.same}개는 뚜렷한 차이가 없었고, {quiz.harmed}개는 오히려 해로웠습니다. <a href={quiz.source.href}>{quiz.source.label}</a>
            </p>
          </>
        )}
      </div>
      <Link className="lap-btn" href="/blog/do-agent-skills-help-explained">도움이 된 스킬은 뭐가 달랐나</Link>
    </Panel>
  );
}

export function RecordPanel({ data: { records }, chosen, onPick }: PickProps) {
  const record = records[chosen];
  return (
    <Panel index={3} title={<>혹시 지금 <br />여기서 막혔나요?</>} lead="만들다가 막히고 고친 기록입니다.">
      <Keys kind="tall" label="막힌 곳 고르기" names={records.map((r) => r.question)} chosen={chosen} onPick={onPick} />
      <div className="lap-out" aria-live="polite">
        <p>{record.answer}</p>
        <Link className="lap-title-link" href={record.href}>{record.title}</Link>
      </div>
    </Panel>
  );
}

export function MakerPanel({ data: { maker } }: { data: LaptopData }) {
  return (
    <Panel index={4} title={<>함께 만들 사람을 <br />찾고 계신가요?</>} lead={`문서 편집기 엔진을 ${maker.engine} 다뤘고, 지금은 AI로 서비스를 만듭니다. 이 블로그도 직접 만들고 있습니다.`}>
      <ul className="lap-picks" data-kind="work">
        {maker.works.map((w) => <li key={w.label}><span>{w.label}</span><strong>{w.text}</strong></li>)}
      </ul>
      <Link className="lap-btn" href="/about">경력 보기</Link>
      <Link className="lap-btn" data-kind="ghost" href="/projects">만든 것 보기</Link>
    </Panel>
  );
}
