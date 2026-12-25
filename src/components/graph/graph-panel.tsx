import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { GraphData, NodeKind } from "@/lib/graph/build-graph";
import { KIND_LABEL, KIND_ORDER } from "@/lib/graph/labels";

const STARTERS = 8;
const LISTED_PER_KIND = 8;

const OPEN_LABEL: Record<Exclude<NodeKind, "topic">, string> = {
  post: "글 읽기",
  project: "프로젝트 보기",
  showcase: "쇼케이스 보기",
  note: "노트 읽기",
  card: "카드 보기",
};

interface Props {
  graph: GraphData;
  neighbors: number[][];
  selected: number;
  onSelect: (index: number) => void;
}

function NodeButton({ graph, index, note, onSelect }: { graph: GraphData; index: number; note?: string; onSelect: Props["onSelect"] }) {
  const node = graph.nodes[index];
  const aside = note ?? node.date?.slice(2);
  return (
    <button
      type="button" onClick={() => onSelect(index)}
      className="flex w-full items-baseline justify-between gap-3 border-b border-hairline py-2.5 text-left text-[15px] leading-snug text-on-surface-variant transition-colors hover:text-do-primary"
    >
      <span className="line-clamp-2">{node.label}</span>
      {aside && <span className="shrink-0 font-code text-[11px] tabular text-on-surface-muted">{aside}</span>}
    </button>
  );
}

/** 선택한 노드의 설명과 이웃. 아무것도 고르지 않았으면 연결이 많은 주제를 출발점으로 준다 */
export function GraphPanel({ graph, neighbors, selected, onSelect }: Props) {
  const frame = "border-t border-hairline p-5 lg:h-[62vh] lg:min-h-[26rem] lg:max-h-[46rem] lg:overflow-y-auto lg:border-l lg:border-t-0";
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pickedHere = useRef(false);

  // 이 패널에서 고르면 누른 버튼이 사라지므로 초점을 새 제목으로 옮긴다
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
    if (pickedHere.current) heading.current?.focus();
    pickedHere.current = false;
  }, [selected]);

  const pick = (index: number) => {
    pickedHere.current = true;
    onSelect(index);
  };

  if (selected < 0) {
    const starters = graph.nodes
      .map((_, i) => i)
      .filter((i) => graph.nodes[i].kind === "topic")
      .sort((a, b) => neighbors[b].length - neighbors[a].length)
      .slice(0, STARTERS);
    return (
      <div ref={panel} className={frame} tabIndex={0} role="region" aria-label="시작할 주제">
        <h2 className="type-title text-on-surface">어디서 시작할까요</h2>
        <p className="mt-2 type-small text-on-surface-variant">점을 누르면 이어진 글이 모입니다. 끌어서 돌리고, 두 손가락으로 확대합니다.</p>
        <div className="mt-5 border-t border-hairline">
          {starters.map((i) => <NodeButton key={graph.nodes[i].id} graph={graph} index={i} note={`${neighbors[i].length}개`} onSelect={pick} />)}
        </div>
      </div>
    );
  }

  const node = graph.nodes[selected];
  const groups = KIND_ORDER.map((kind) => {
    const members = neighbors[selected]
      .filter((i) => graph.nodes[i].kind === kind)
      .sort((a, b) => ((graph.nodes[a].date ?? "") < (graph.nodes[b].date ?? "") ? 1 : -1));
    return { kind, members };
  }).filter((g) => g.members.length > 0);

  return (
    <div ref={panel} className={frame} tabIndex={0} role="region" aria-label="선택한 항목">
      <p className="meta-line">
        <span>{KIND_LABEL[node.kind]}</span>
        {node.date && <span>{node.date}</span>}
      </p>
      <h2 ref={heading} tabIndex={-1} className="mt-2 type-title text-on-surface outline-none">{node.label}</h2>
      {node.blurb && <p className="mt-3 type-small text-on-surface-variant">{node.blurb}</p>}
      {node.href && node.kind !== "topic" && (
        <Link href={node.href} className="text-link mt-4 inline-flex items-center gap-1.5">
          {OPEN_LABEL[node.kind]} <ArrowRight aria-hidden size={15} />
        </Link>
      )}
      {groups.map(({ kind, members }) => (
        <div key={kind} className="mt-6">
          <h3 className="border-b border-on-surface pb-2 font-code text-xs text-on-surface-muted">
            {KIND_LABEL[kind]} {members.length}
          </h3>
          {members.slice(0, LISTED_PER_KIND).map((i) => <NodeButton key={graph.nodes[i].id} graph={graph} index={i} onSelect={pick} />)}
          {members.length > LISTED_PER_KIND && (
            <p className="pt-2 text-[13px] text-on-surface-muted">최근 {LISTED_PER_KIND}개만 표시했습니다.</p>
          )}
        </div>
      ))}
    </div>
  );
}
