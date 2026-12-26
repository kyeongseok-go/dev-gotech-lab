"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { ViewName } from "@/lib/graph/home-camera";
import type { MapModel } from "@/lib/graph/home-model";
import type { StaticModel } from "@/lib/graph/home-svg";
import type { Engine } from "./map-engine";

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
  /** 서버가 그린 정지 도판에서 고른 기둥 */
  firstPillar: number;
  pillar: number;
  /** 짚은 점. 없으면 -1 */
  point: number;
  /** 기둥을 부르는 말. "주제", "분야" 등 */
  noun: string;
  /** byKey: 화살표 키로 옆 기둥으로 옮겼다 */
  onPillar: (index: number, byKey?: boolean) => void;
  onPoint: (index: number) => void;
  /** 점을 골랐을 때 할 일. 없으면 점의 주소로 간다 */
  onOpen?: (index: number) => void;
  /** 서버가 그린 정지 도판(SVG) */
  children: ReactNode;
}

/** 서버가 정한 이름표 자리. 엔진이 오면 transform 과 줄 길이를 이어받는다 */
const placeOf = ({ left, top, wide, narrow, lead }: StaticModel["labels"][number]) =>
  ({ left: `${left}%`, top: `${top}%`, "--wide": wide.move, "--narrow": narrow.move, "--lead": `${lead.length}px`, "--lead-at": `${lead.at * 100}%` }) as CSSProperties;

/** 돌려 볼 수 있는 입체 모형. 무엇을 골랐는지는 부모가 정한다. 그리기 엔진은 화면에 가까워질 때 따로 받는다 */
export function MapStage({ model, labels, firstPillar, pillar, point, noun, onPillar, onPoint, onOpen, children }: Props) {
  const [isSpinning, setSpinning] = useState(true);
  const [view, setView] = useState<ViewName | null>("model");
  const [status, setStatus] = useState<Status>("still");
  const [shownPillar, setShownPillar] = useState(pillar);
  // 어디서 골랐든 고른 기둥이 바뀌면 스스로 돌기를 멈춘다
  if (shownPillar !== pillar) {
    setShownPillar(pillar);
    setSpinning(false);
  }
  const isLive = status === "live";
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tagRef = useRef<HTMLAnchorElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const engine = useRef<Engine | null>(null);
  const latest = useRef({ pillar, onPillar, onPoint, onOpen });
  useEffect(() => {
    const isTurned = latest.current.pillar !== pillar;
    latest.current = { pillar, onPillar, onPoint, onOpen };
    if (isTurned) engine.current?.setPillar(pillar, true);
  });

  useEffect(() => {
    const [stage, canvas, tag, readout] = [stageRef.current, canvasRef.current, tagRef.current, readoutRef.current];
    if (!stage || !canvas || !tag || !readout) return;
    let isGone = false;
    // 바쁠 때는 "밖"과 "안"이 한 번에 묶여 온다. 첫 소식만 보면 영영 켜지지 않으므로 마지막 것을 본다
    const near = new IntersectionObserver((entries) => {
      if (!entries.at(-1)?.isIntersecting) return;
      near.disconnect();
      import("./map-engine").then(({ startEngine }) => {
        // 다른 페이지로 넘어가는 순간에는 정리보다 먼저 이름표 ref 가 비므로, 무대가 붙어 있는지도 본다
        if (isGone || !stage.isConnected) return;
        engine.current = startEngine({
          stage, canvas, tag, readout, model,
          labels: buttons.current.filter((b) => b !== null),
          slots: labels.map((l) => (window.innerWidth < 640 ? l.narrow : l.wide)).map(({ slot, isShown }) => (isShown ? slot : -1)),
          pillar: latest.current.pillar,
          isSpinning: true,
          opensAtOnce: latest.current.onOpen !== undefined,
          onPoint: (index) => latest.current.onPoint(index),
          onPillar: (index) => latest.current.onPillar(index),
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

  useEffect(() => engine.current?.setPoint(point), [point, isLive]);
  useEffect(() => engine.current?.setSpin(isSpinning), [isSpinning, isLive]);

  const lookFrom = (name: ViewName) => {
    setView(name);
    setSpinning(false);
    engine.current?.setView(name);
  };
  const step = (by: number) => {
    const next = (pillar + by + model.pillars.length) % model.pillars.length;
    onPillar(next, true);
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
  const onTagClick = (e: MouseEvent) => {
    // 새 탭으로 열려는 누름은 링크 그대로 둔다
    if (!onOpen || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    onOpen(point);
  };
  const picked = point >= 0 ? model.points[point] : null;

  return (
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
              data-wide-off={labels[i].wide.isShown ? undefined : ""}
              data-narrow-off={labels[i].narrow.isShown ? undefined : ""}
              style={placeOf(labels[i])}
              onClick={() => onPillar(i)}
            >
              {t.name}
            </button>
          ))}
        </div>
        {/* 짚은 점의 제목. 같은 링크가 표제란과 아래 목록에 있어 보조 기술에는 숨긴다 */}
        <Link ref={tagRef} href={picked?.href ?? "/"} prefetch={false} className="kmap-tag" data-on={picked ? "" : undefined} aria-hidden tabIndex={-1} onClick={onTagClick}>
          <small>{picked?.note}</small>
          {picked?.title}
        </Link>
      </div>

      <p className="kmap-hint" role="status">
        {status === "live" && (
          <>
            <span className="kmap-hint-mouse">끌면 돌아가고, 점을 고르면 열려요.</span>
            <span className="kmap-hint-touch">{onOpen ? "옆으로 밀면 돌아가고, 점을 누르면 열려요." : "옆으로 밀면 돌아가요. 점을 누르면 제목이 뜨고, 한 번 더 누르면 열려요."}</span>
          </>
        )}
        {status === "still" && "모든 항목은 아래 목록에서도 열 수 있어요."}
        {status === "failed" && `움직이는 모형을 불러오지 못해 멈춘 그림으로 보여 줘요. ${noun} 고르기와 아래 목록은 그대로 쓸 수 있어요.`}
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
  );
}
