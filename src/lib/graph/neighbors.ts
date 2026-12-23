import type { DocLink } from "./build-graph";

/** out = 이 글이 가리킴, in = 이 글을 가리킴, both = 서로 */
export type LinkDirection = "both" | "out" | "in";

export interface LocalNeighbor {
  id: string;
  direction: LinkDirection;
}

const DIRECTION_ORDER: readonly LinkDirection[] = ["both", "out", "in"];

/** 문서 하나와 직접 이어진 같은 종류의 문서. 서로 이은 것부터 limit 개까지 */
export function localNeighbors(id: string, links: readonly DocLink[], limit: number): LocalNeighbor[] {
  const kind = `${id.split(":")[0]}:`;
  const targets = new Set(links.filter(([from]) => from === id).map(([, to]) => to));
  const sources = new Set(links.filter(([, to]) => to === id).map(([from]) => from));
  return [...new Set([...targets, ...sources])]
    .filter((other) => other !== id && other.startsWith(kind))
    .map((other): LocalNeighbor => ({
      id: other,
      direction: targets.has(other) && sources.has(other) ? "both" : targets.has(other) ? "out" : "in",
    }))
    .sort((a, b) => DIRECTION_ORDER.indexOf(a.direction) - DIRECTION_ORDER.indexOf(b.direction))
    .slice(0, limit);
}
