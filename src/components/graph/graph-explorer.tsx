"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { neighborsOf, type GraphData, type NodeKind } from "@/lib/graph/build-graph";
import { KIND_LABEL, KIND_ORDER } from "@/lib/graph/labels";
import { GraphCanvas, type GraphCanvasHandle } from "./graph-canvas";
import { GraphPanel } from "./graph-panel";
import { GraphSearch } from "./graph-search";

const NODE_PARAM = "node";
const ZOOM_STEP = 1.35;

/** 선택한 노드를 주소에 남긴다(공유·새로고침용). 뒤로 가기를 더럽히지 않게 replace 만 쓴다 */
function writeNodeParam(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set(NODE_PARAM, id);
  else url.searchParams.delete(NODE_PARAM);
  window.history.replaceState(null, "", url);
}

/** 주소의 ?node= 를 읽어 알린다. 이것만 Suspense 안에 두어 나머지는 정적 HTML 로 남긴다 */
function NodeParam({ onChange }: { onChange: (id: string | null) => void }) {
  const id = useSearchParams().get(NODE_PARAM);
  useEffect(() => onChange(id), [id, onChange]);
  return null;
}

export function GraphExplorer({ graph }: { graph: GraphData }) {
  const neighbors = useMemo(() => neighborsOf(graph), [graph]);
  const [selected, setSelected] = useState(-1);
  const [hidden, setHidden] = useState<ReadonlySet<NodeKind>>(() => new Set());
  const [spinning, setSpinning] = useState(true);
  const canvas = useRef<GraphCanvasHandle>(null);

  // 선택의 기준은 주소 하나다. 고르면 주소만 바꾸고, 화면은 주소를 따라간다(메뉴·뒤로 가기 포함)
  const select = (index: number) => writeNodeParam(index >= 0 ? graph.nodes[index].id : null);
  const followParam = useCallback((id: string | null) => {
    const index = id ? graph.nodes.findIndex((n) => n.id === id) : -1;
    setSelected(index);
    if (index < 0) return;
    const { kind } = graph.nodes[index];
    setSpinning(false);
    setHidden((prev) => (prev.has(kind) ? new Set([...prev].filter((k) => k !== kind)) : prev));
  }, [graph]);

  const toggleKind = (kind: NodeKind) => {
    const next = new Set(hidden);
    if (!next.delete(kind)) next.add(kind);
    setHidden(next);
    if (selected >= 0 && next.has(graph.nodes[selected].kind)) select(-1);
  };

  const counts = useMemo(() => {
    const map = new Map<NodeKind, number>();
    for (const n of graph.nodes) map.set(n.kind, (map.get(n.kind) ?? 0) + 1);
    return map;
  }, [graph]);

  const control = "inline-flex size-10 items-center justify-center border border-hairline bg-page text-on-surface-variant transition-colors hover:border-on-surface hover:text-on-surface";

  return (
    <section aria-label="지식 그래프 탐색" className="border border-hairline">
      <Suspense fallback={null}><NodeParam onChange={followParam} /></Suspense>
      <p aria-live="polite" className="sr-only">
        {selected >= 0 && `${graph.nodes[selected].label} 선택됨. 이어진 항목 ${neighbors[selected].length}개`}
      </p>
      <div className="flex flex-col gap-4 border-b border-hairline p-4 md:flex-row md:items-center md:justify-between md:px-5">
        <GraphSearch nodes={graph.nodes} onSelect={select} />
        <div role="group" aria-label="표시할 종류" className="flex flex-wrap gap-2">
          {KIND_ORDER.filter((k) => counts.has(k)).map((kind) => (
            <button key={kind} type="button" className="tag-chip" aria-pressed={!hidden.has(kind)} onClick={() => toggleKind(kind)}>
              {KIND_LABEL[kind]} <span className="tabular opacity-70">{counts.get(kind)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="relative h-[62vh] min-h-[26rem] max-h-[46rem] overflow-hidden">
          <GraphCanvas
            ref={canvas} graph={graph} neighbors={neighbors} hidden={hidden} selected={selected}
            spinning={spinning} onSelect={select} onGrab={() => setSpinning(false)}
          />
          <div className="absolute bottom-4 left-4 flex gap-1.5">
            <button type="button" className={`${control} motion-reduce:hidden`} aria-label={spinning ? "회전 멈추기" : "회전 시작"} onClick={() => setSpinning((s) => !s)}>
              {spinning ? <Pause aria-hidden size={16} /> : <Play aria-hidden size={16} />}
            </button>
            <button type="button" className={control} aria-label="확대" onClick={() => canvas.current?.zoomBy(ZOOM_STEP)}>
              <Plus aria-hidden size={16} />
            </button>
            <button type="button" className={control} aria-label="축소" onClick={() => canvas.current?.zoomBy(1 / ZOOM_STEP)}>
              <Minus aria-hidden size={16} />
            </button>
            <button
              type="button" className={control} aria-label="처음 위치로"
              onClick={() => {
                select(-1);
                canvas.current?.reset();
              }}
            >
              <RotateCcw aria-hidden size={16} />
            </button>
          </div>
        </div>
        <GraphPanel graph={graph} neighbors={neighbors} selected={selected} onSelect={select} />
      </div>
    </section>
  );
}
