"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { ViewName } from "@/lib/graph/home-camera";
import type { MapModel } from "@/lib/graph/home-model";
import type { StaticModel } from "@/lib/graph/home-svg";
import type { Engine } from "./map-engine";
import { MapPanel } from "./map-panel";

const VIEW_BUTTONS: readonly { name: ViewName; label: string }[] = [
  { name: "model", label: "입체" },
  { name: "plan", label: "평면" },
  { name: "front", label: "정면" },
];
/** 화면에 들어오기 전에 엔진을 받아 두는 거리 */
const LOAD_MARGIN = "500px";

type Status = "still" | "live" | "failed";

interface Props {
  model: MapModel;
  labels: StaticModel["labels"];
  firstPillar: number;
  /** 기둥을 부르는 말. "주제", "분야" 등 */
  noun: string;
  /** 표제란 맨 아래 링크. 주소 뒤에 기둥 id 가 붙는다 */
  more: { label: string; hrefBase: string };
  /** 서버가 그린 정지 도판(SVG) */
  children: ReactNode;
}

/** 돌려 볼 수 있는 지식 모형. 그리기 엔진은 도판이 화면에 가까워질 때 따로 받는다 */
export function KnowledgeMap({ model, labels, firstPillar, noun, more, children }: Props) {
  const [pillar, setPillar] = useState(firstPillar);
  const [point, setPoint] = useState(-1);
  const [isSpinning, setSpinning] = useState(true);
  const [view, setView] = useState<ViewName | null>("model");
  const [status, setStatus] = useState<Status>("still");
  const isLive = status === "live";
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tagRef = useRef<HTMLAnchorElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const engine = useRef<Engine | null>(null);
  // 엔진이 도착하기 전에 고른 기둥을 넘겨주기 위한 값
  const latestPillar = useRef(firstPillar);

  const choose = (index: number) => {
    latestPillar.current = index;
    setPillar(index);
    setPoint(-1);
    setSpinning(false);
    engine.current?.setPillar(index, true);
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
          slots: labels.map((l) => (window.innerWidth < 640 ? l.narrow : l.wide)).map(({ slot, isShown }) => (isShown ? slot : -1)),
          pillar: latestPillar.current,
          isSpinning: true,
          onPoint: setPoint,
          onPillar: (index) => chooseRef.current(index),
          onGrab: () => {
            setSpinning(false);
            setView(null);
          },
        });
        setStatus("live");
      }).catch((error: unknown) => {
        // 정지 도판과 표제란, 아래 목록은 엔진 없이도 그대로 쓸 수 있다
        setStatus("failed");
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

  useEffect(() => engine.current?.setPoint(point), [point]);
  useEffect(() => engine.current?.setSpin(isSpinning), [isSpinning, isLive]);

  const lookFrom = (name: ViewName) => {
    setView(name);
    setSpinning(false);
    engine.current?.setView(name);
  };
  const step = (by: number) => {
    const next = (pillar + by + model.pillars.length) % model.pillars.length;
    choose(next);
    return next;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    // Alt+왼쪽(뒤로 가기) 같은 브라우저 단축키는 그대로 둔다
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -pillar, End: model.pillars.length - 1 - pillar }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    // 숨어 있던 이름표는 고른 뒤에야 보여서 초점을 받을 수 있다
    let next = pillar;
    flushSync(() => {
      next = step(by);
    });
    buttons.current[next]?.focus({ preventScroll: true });
  };
  const picked = point >= 0 ? model.points[point] : null;

  return (
    <div className="kmap">
      <div className="kmap-board">
        <div ref={stageRef} className="kmap-stage" data-other={pillar !== firstPillar ? "" : undefined}>
          {children}
          <canvas ref={canvasRef} aria-hidden className="kmap-canvas" />
          <div role="radiogroup" aria-label={`${noun} 고르기`} onKeyDown={onKeyDown}>
            {model.pillars.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => { buttons.current[i] = el; }}
                type="button"
                role="radio"
                aria-checked={i === pillar}
                tabIndex={i === pillar ? 0 : -1}
                className="kmap-label"
                data-wide={labels[i].wide.slot}
                data-wide-off={labels[i].wide.isShown ? undefined : ""}
                data-narrow={labels[i].narrow.slot}
                data-narrow-off={labels[i].narrow.isShown ? undefined : ""}
                style={{ left: `${labels[i].left}%`, top: `${labels[i].top}%` }}
                onClick={() => choose(i)}
              >
                {t.name} <span>{t.value}</span>
              </button>
            ))}
          </div>
          {/* 짚은 점의 제목. 같은 링크가 표제란과 아래 목록에 있어 보조 기술에는 숨긴다 */}
          <Link ref={tagRef} href={picked?.href ?? "/graph"} prefetch={false} className="kmap-tag" data-on={picked ? "" : undefined} aria-hidden tabIndex={-1}>
            <small>{picked ? model.kinds[picked.kind] : ""}</small>
            {picked?.title}
          </Link>
        </div>

        <p className="kmap-hint" role="status">
          {status === "live" && (
            <>
              <span className="kmap-hint-mouse">끌면 돌아가고, 점을 고르면 열립니다.</span>
              <span className="kmap-hint-touch">옆으로 밀면 돌아갑니다. 점을 누르면 제목이 뜨고, 한 번 더 누르면 열립니다.</span>
            </>
          )}
          {status === "still" && "모든 항목은 아래 목록에서도 열 수 있습니다."}
          {status === "failed" && `움직이는 모형을 불러오지 못해 멈춘 그림으로 보여 줍니다. ${noun} 이동과 아래 목록은 그대로 쓸 수 있습니다.`}
        </p>
        <div className="kmap-tools">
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
      <MapPanel model={model} noun={noun} more={more} pillar={pillar} point={point} onStep={step} onPoint={setPoint} />
    </div>
  );
}
