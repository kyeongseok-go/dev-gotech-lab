"use client";

import { useEffect, useImperativeHandle, useRef, type PointerEvent, type Ref } from "react";
import { approach, clamp, ENTRANCE, HOME, isSettled, nearestTurn, PITCH_LIMIT, ZOOM_MAX, ZOOM_MIN, type Camera, type Projected } from "@/lib/graph/camera";
import { drawGraph, pickNode, readPalette, type Palette, type Scene } from "./draw-graph";

const SPIN_PER_SECOND = 0.09;
const EASE_PER_SECOND = 5;
const TAP_SLOP = 6;
const FOCUS_ZOOM = 1.7;

export interface GraphCanvasHandle {
  zoomBy: (factor: number) => void;
  reset: () => void;
}

interface Props extends Omit<Scene, "active"> {
  spinning: boolean;
  onSelect: (index: number) => void;
  onGrab: () => void;
  ref?: Ref<GraphCanvasHandle>;
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 3D 좌표를 캔버스에 투영해 그린다. 움직일 때만 프레임을 돌리고, 화면 밖이면 멈춘다 */
export function GraphCanvas({ graph, neighbors, hidden, selected, spinning, onSelect, onGrab, ref }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const camera = useRef<Camera>(ENTRANCE);
  const goal = useRef<Camera>(HOME);
  const hovered = useRef(-1);
  const points = useRef<(Projected | null)[]>([]);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const travelled = useRef(0);
  const wake = useRef<() => void>(() => {});
  const live = useRef({ graph, neighbors, hidden, selected, spinning });

  useEffect(() => {
    live.current = { graph, neighbors, hidden, selected, spinning };
    wake.current();
  }, [graph, neighbors, hidden, selected, spinning]);

  useEffect(() => {
    goal.current = selected >= 0
      ? { ...goal.current, target: graph.nodes[selected].pos, zoom: Math.max(goal.current.zoom, FOCUS_ZOOM) }
      : { ...goal.current, target: HOME.target };
    wake.current();
  }, [selected, graph]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let last = 0;
    let visible = true;
    let size = { width: 0, height: 0 };
    let palette: Palette = readPalette(canvas);

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      const state = live.current;
      const spin = state.spinning && pointers.current.size === 0 && hovered.current < 0 && !prefersReducedMotion();
      if (spin) goal.current = { ...goal.current, yaw: goal.current.yaw + SPIN_PER_SECOND * dt };
      camera.current = prefersReducedMotion() ? goal.current : approach(camera.current, goal.current, 1 - Math.exp(-EASE_PER_SECOND * dt));
      const active = hovered.current >= 0 ? hovered.current : state.selected;
      points.current = drawGraph(ctx, { ...state, active }, camera.current, size.width, size.height, palette);
      if (visible && (spin || !isSettled(camera.current, goal.current))) {
        last = now;
        frame = requestAnimationFrame(tick);
      } else {
        last = 0;
      }
    };
    const start = () => {
      if (!frame && visible && size.width > 0) frame = requestAnimationFrame(tick);
    };
    wake.current = start;

    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = { width, height };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      start();
    });
    resize.observe(canvas);
    const onScreen = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      start();
    });
    onScreen.observe(canvas);
    const theme = new MutationObserver(() => {
      palette = readPalette(canvas);
      start();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // 휠은 페이지 스크롤에 남겨 두고, 확대 동작(트랙패드 핀치 = ctrl+wheel)만 받는다. passive 해제가 필요해 직접 붙인다
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      goal.current = { ...goal.current, zoom: clamp(goal.current.zoom * Math.exp(-e.deltaY * 0.01), ZOOM_MIN, ZOOM_MAX) };
      start();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(frame);
      wake.current = () => {};
      resize.disconnect();
      onScreen.disconnect();
      theme.disconnect();
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  useImperativeHandle(ref, () => ({
    zoomBy: (factor) => {
      goal.current = { ...goal.current, zoom: clamp(goal.current.zoom * factor, ZOOM_MIN, ZOOM_MAX) };
      wake.current();
    },
    reset: () => {
      goal.current = { ...HOME, yaw: nearestTurn(HOME.yaw, camera.current.yaw) };
      wake.current();
    },
  }), []);

  const locate = (e: PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || e.ctrlKey) return; // 보조 클릭은 pointerup 이 오지 않을 수 있다
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, locate(e));
    // 두 손가락이 닿은 동작은 끝까지 탭으로 보지 않는다
    travelled.current = pointers.current.size === 1 ? 0 : Infinity;
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const at = locate(e);
    const from = pointers.current.get(e.pointerId);
    if (!from) {
      const next = pickNode(points.current, at.x, at.y, 16);
      if (next === hovered.current) return;
      hovered.current = next;
      e.currentTarget.style.cursor = next >= 0 ? "pointer" : "";
      wake.current();
      return;
    }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, at);
    travelled.current += Math.hypot(at.x - from.x, at.y - from.y);
    if (other) {
      const ratio = Math.hypot(at.x - other.x, at.y - other.y) / Math.max(1, Math.hypot(from.x - other.x, from.y - other.y));
      goal.current = { ...goal.current, zoom: clamp(goal.current.zoom * ratio, ZOOM_MIN, ZOOM_MAX) };
    } else if (travelled.current > TAP_SLOP) {
      hovered.current = -1;
      onGrab();
      goal.current = {
        ...goal.current,
        yaw: goal.current.yaw + (at.x - from.x) * 0.006,
        pitch: clamp(goal.current.pitch + (at.y - from.y) * 0.006, -PITCH_LIMIT, PITCH_LIMIT),
      };
    }
    wake.current();
  };

  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const wasDown = pointers.current.delete(e.pointerId);
    if (!wasDown || travelled.current > TAP_SLOP) return;
    const at = locate(e);
    hovered.current = -1;
    onSelect(pickNode(points.current, at.x, at.y, e.pointerType === "mouse" ? 16 : 28));
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="주제와 글의 연결을 3차원으로 보여 주는 그래프. 같은 내용을 아래 색인에서 목록으로 볼 수 있습니다."
      className="block size-full cursor-grab touch-pan-y active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
      onPointerLeave={() => {
        hovered.current = -1;
        wake.current();
      }}
    />
  );
}
