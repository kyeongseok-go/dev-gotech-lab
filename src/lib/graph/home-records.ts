import { neighborsOf, type GraphData } from "./build-graph";
import type { PillarInput, PointInput } from "./home-model";
import { KIND_LABEL } from "./labels";

/** 글 그래프 → 모형 입력. 주제가 기둥(높이 = 이어진 기록 수), 글·프로젝트·쇼케이스가 점이다. 카드뉴스는 싣지 않는다 */
export function recordsForMap(graph: GraphData): { pillars: PillarInput[]; points: PointInput[] } {
  const neighbors = neighborsOf(graph);
  const isRecord = (i: number) => graph.nodes[i].kind !== "topic" && graph.nodes[i].kind !== "card";
  const at = graph.nodes.map((_, i) => i);
  return {
    pillars: at.filter((i) => graph.nodes[i].kind === "topic").map((i) => {
      const { id, label, blurb } = graph.nodes[i];
      return { id, name: label, blurb, value: neighbors[i].filter(isRecord).length };
    }).filter((p) => p.value > 0),
    points: at.filter(isRecord).map((i) => {
      const { id, label, kind, href } = graph.nodes[i];
      return { id, title: label, kind: KIND_LABEL[kind], href: href ?? "/graph", pillars: neighbors[i].map((j) => graph.nodes[j]).filter((n) => n.kind === "topic").map((n) => n.id) };
    }),
  };
}
