"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { ViewName } from "@/lib/graph/home-camera";
import type { HomeModel } from "@/lib/graph/home-model";
import type { StaticModel } from "@/lib/graph/home-svg";
import { KIND_LABEL } from "@/lib/graph/labels";
import type { Engine } from "./map-engine";
import { MapPanel } from "./map-panel";

const VIEW_BUTTONS: readonly { name: ViewName; label: string }[] = [
  { name: "model", label: "입체" },
  { name: "plan", label: "평면" },
  { name: "front", label: "정면" },
];
/** 화면에 들어오기 전에 엔진을 받아 두는 거리 */
const LOAD_MARGIN = "500px";

interface Props {
  model: HomeModel;
  labels: StaticModel["labels"];
  firstTopic: number;
  /** 서버가 그린 정지 도판(SVG) */
  children: ReactNode;
}

/** 돌려 볼 수 있는 지식 모형. 그리기 엔진은 도판이 화면에 가까워질 때 따로 받는다 */
export function KnowledgeMap({ model, labels, firstTopic, children }: Props) {
  const [topic, setTopic] = useState(firstTopic);
  const [doc, setDoc] = useState(-1);
  const [isSpinning, setSpinning] = useState(true);
  const [view, setView] = useState<ViewName | null>("model");
  const [isLive, setLive] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tagRef = useRef<HTMLAnchorElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const engine = useRef<Engine | null>(null);
  // 엔진이 도착하기 전에 고른 주제를 넘겨주기 위한 값
  const latestTopic = useRef(firstTopic);

  const choose = (index: number) => {
    latestTopic.current = index;
    setTopic(index);
    setDoc(-1);
    setSpinning(false);
    engine.current?.setTopic(index, true);
  };
  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });

  useEffect(() => {
    const [stage, canvas, tag, readout] = [stageRef.current, canvasRef.current, tagRef.current, readoutRef.current];
    if (!stage || !canvas || !tag || !readout) return;
    let isGone = false;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      import("./map-engine").then(({ startEngine }) => {
        if (isGone) return;
        engine.current = startEngine({
          stage, canvas, tag, readout, model,
          labels: buttons.current.filter((b) => b !== null),
          slots: labels.map((l) => (window.innerWidth < 640 ? l.narrow : l.wide)),
          topic: latestTopic.current,
          isSpinning: true,
          onDoc: setDoc,
          onTopic: (index) => chooseRef.current(index),
          onGrab: () => {
            setSpinning(false);
            setView(null);
          },
        });
        setLive(true);
      }).catch((error: unknown) => {
        // 정지 도판과 표제란, 아래 목록은 엔진 없이도 그대로 쓸 수 있다
        console.warn("지식 모형을 불러오지 못해 정지 도판으로 둡니다.", error);
      });
    }, { rootMargin: LOAD_MARGIN });
    near.observe(stage);
    return () => {
      isGone = true;
      near.disconnect();
      engine.current?.destroy();
      engine.current = null;
    };
  }, [model, labels]);

  useEffect(() => engine.current?.setDoc(doc), [doc]);
  useEffect(() => engine.current?.setSpin(isSpinning), [isSpinning, isLive]);

  const lookFrom = (name: ViewName) => {
    setView(name);
    setSpinning(false);
    engine.current?.setView(name);
  };
  const step = (by: number) => {
    const next = (topic + by + model.topics.length) % model.topics.length;
    choose(next);
    return next;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -topic, End: model.topics.length - 1 - topic }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    buttons.current[step(by)]?.focus({ preventScroll: true });
  };
  const picked = doc >= 0 ? model.docs[doc] : null;

  return (
    <div className="kmap">
      <div className="kmap-board">
        <div ref={stageRef} className="kmap-stage">
          {children}
          <canvas ref={canvasRef} aria-hidden className="kmap-canvas" />
          <div role="radiogroup" aria-label="주제 고르기" onKeyDown={onKeyDown}>
            {model.topics.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => { buttons.current[i] = el; }}
                type="button"
                role="radio"
                aria-checked={i === topic}
                tabIndex={i === topic ? 0 : -1}
                className="kmap-label"
                data-wide={labels[i].wide}
                data-narrow={labels[i].narrow}
                style={{ left: `${labels[i].left}%`, top: `${labels[i].top}%` }}
                onClick={() => choose(i)}
              >
                {t.label} <span>{t.docs.length}</span>
              </button>
            ))}
          </div>
          {/* 짚은 점의 제목. 같은 링크가 표제란과 아래 목록에 있어 보조 기술에는 숨긴다 */}
          <Link ref={tagRef} href={picked?.href ?? "/graph"} prefetch={false} className="kmap-tag" data-on={picked ? "" : undefined} aria-hidden tabIndex={-1}>
            <small>{picked ? [KIND_LABEL[picked.kind], picked.date].filter(Boolean).join(" · ") : ""}</small>
            {picked?.title}
          </Link>
        </div>

        <div className="kmap-tools" data-ready={isLive ? "" : undefined}>
          <div role="group" aria-label="보는 방향" className="flex">
            {VIEW_BUTTONS.map(({ name, label }) => (
              <button key={name} type="button" className="kmap-tool" aria-pressed={view === name} disabled={!isLive} onClick={() => lookFrom(name)}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="kmap-tool kmap-spin" disabled={!isLive} onClick={() => setSpinning(!isSpinning)}>
            {isSpinning ? "회전 멈춤" : "다시 돌리기"}
          </button>
          <span ref={readoutRef} aria-hidden className="kmap-readout" />
        </div>
      </div>
      <MapPanel model={model} topic={topic} doc={doc} onStep={step} onDoc={setDoc} />
    </div>
  );
}
