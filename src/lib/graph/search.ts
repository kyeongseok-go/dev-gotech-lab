import type { GraphNode } from "./build-graph";

const LIMIT = 8;
const squash = (s: string) => s.toLowerCase().replace(/[\s·.\-_/]+/g, "");

/** 띄어쓰기·구두점을 무시하고 찾는다. 제목 앞부분 > 제목 > 설명 순, 같은 순위면 주제가 먼저 */
export function searchNodes(nodes: readonly GraphNode[], query: string): number[] {
  const q = squash(query);
  if (!q) return [];
  return nodes
    .map((node, index) => {
      const label = squash(node.label);
      const base = label.startsWith(q) ? 3 : label.includes(q) ? 2 : squash(node.blurb).includes(q) ? 1 : 0;
      return { index, score: base === 0 ? 0 : base + (node.kind === "topic" ? 0.5 : 0) };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, LIMIT)
    .map((r) => r.index);
}
