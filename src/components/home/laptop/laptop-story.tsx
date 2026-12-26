"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { LaptopData } from "@/lib/home-laptop";
import { LAYER_NAMES } from "@/lib/laptop-timeline";
import { JobPanel, MakerPanel, NewsPanel, QuizPanel, RecordPanel } from "./panels";
import { goToLayer, useStory } from "./use-story";

/** 층마다 답하는 질문 */
const QUESTIONS = ["오늘 무슨 일이 있었나", "어떤 도구에 맡길까", "정말 효과가 있을까", "막혔을 때 어떻게 풀까", "누가 만들었나"] as const;
const AFTER = "after-laptop";
const FIRST_JOB = 1;

interface LaptopStoryProps {
  data: LaptopData;
  /** 노트북 화면에 띄울 홈페이지 첫 화면 */
  homeSrc: string;
  /** 로고에서 G 만 잘라 낸 원본 색 그림 */
  markSrc: string;
  /** 제목, 소개, 단추. 서버에서 그린다 */
  children: ReactNode;
}

/**
 * 홈 첫 장면. 스크롤하면 노트북이 돌아서 홈페이지를 보여 주고, 닫혔다가 다섯 층으로 벌어진다.
 * 3D 는 손을 댄 뒤에 따로 받고, 그 전이나 못 쓸 때는 같은 구도의 정지 그림을 보여 준다.
 */
export function LaptopStory({ data, homeSrc, markSrc, children }: LaptopStoryProps) {
  const root = useRef<HTMLElement>(null);
  const [card, setCard] = useState(0);
  const [job, setJob] = useState(FIRST_JOB);
  const [pack, setPack] = useState(0);
  const [guess, setGuess] = useState<number | null>(null);
  useStory(root, { data, homeSrc, markSrc, choice: { card, job, pack, isOpen: guess !== null }, setCard, setJob, setPack });

  const jump = (i: number) => (event: MouseEvent) => {
    if (goToLayer(root.current, i, event.detail === 0)) event.preventDefault();
  };
  return (
    <section ref={root} className="lap" aria-labelledby="hero-title">
      <div className="lap-stage">
        <canvas className="lap-canvas" aria-hidden="true" />
        <Poster />
        <div className="lap-veil" aria-hidden />
        <div className="lap-hero" data-copy="hero">{children}</div>
        <p className="lap-hint" aria-hidden>스크롤해서 뜯어보기</p>
        <nav className="lap-rail" aria-label="노트북 층 바로가기">
          {LAYER_NAMES.map((name, i) => <a key={name} href={`#lap-${i}`} data-layer={i} onClick={jump(i)}>{name}</a>)}
          <a className="lap-skip" href={`#${AFTER}`}>건너뛰기</a>
        </nav>
        <div className="lap-open">
          <p className="lap-turn" data-copy="turn">뜯어보면 <br />어렵지 않습니다.</p>
          <Image className="lap-still" data-open src="/images/laptop/open.webp" alt="" width={1000} height={1000} unoptimized loading="lazy" />
          <svg className="lap-wires" aria-hidden>
            {LAYER_NAMES.map((name) => <g key={name}><circle r="4" /><polyline /></g>)}
          </svg>
          <ol className="lap-parts">
            {LAYER_NAMES.map((name, i) => (
              <li key={name}><a href={`#lap-${i}`} onClick={jump(i)}><b>{name}</b><strong>{QUESTIONS[i]}</strong></a></li>
            ))}
          </ol>
        </div>
        <NewsPanel data={data} chosen={card} onPick={setCard} />
        <JobPanel data={data} chosen={job} onPick={setJob} />
        <QuizPanel data={data} guess={guess} onGuess={setGuess} />
        <RecordPanel data={data} chosen={pack} onPick={setPack} />
        <MakerPanel data={data} />
        <div className="lap-end" data-copy="end">
          <p>다 뜯어 봤으니, <br />이제 같이 만들어요.</p>
          <Link className="lap-btn" href="/blog">최신 글 읽기</Link>
        </div>
      </div>
    </section>
  );
}

/** 3D 와 같은 구도의 정지 그림. 바탕이 투명해 두 테마에 함께 쓴다 */
const Poster = () => (
  <picture className="lap-poster">
    <source media="(max-width: 820px)" srcSet="/images/laptop/hero-phone.webp" width={780} height={560} />
    <img src="/images/laptop/hero.webp" alt="뚜껑에 G 무늬를 새긴 노트북" width={1300} height={1000} fetchPriority="high" decoding="async" />
  </picture>
);
