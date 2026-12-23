import type { DocLink } from "./build-graph";

/** out = 이 글이 가리킴, in = 이 글을 가리킴, both = 서로, none = 본문 링크 없이 곁에 둔 글 */
export type LinkDirection = "both" | "out" | "in" | "none";

export interface LocalNeighbor {
  id: string;
  direction: LinkDirection;
}

const DIRECTION_ORDER: readonly LinkDirection[] = ["both", "out", "in", "none"];

function directionOf(isTarget: boolean, isSource: boolean): LinkDirection {
  if (isTarget) return isSource ? "both" : "out";
  return isSource ? "in" : "none";
}

/**
 * 문서 하나와 직접 이어진 같은 종류의 문서를 limit 개까지.
 * beside(연재의 앞뒤 편)를 먼저, 그다음 서로 이은 것부터 고른다. 방향은 links 로만 정한다.
 */
export function localNeighbors(id: string, links: readonly DocLink[], limit: number, beside: readonly string[] = []): LocalNeighbor[] {
  const kind = `${id.split(":")[0]}:`;
  const targets = new Set(links.filter(([from]) => from === id).map(([, to]) => to));
  const sources = new Set(links.filter(([, to]) => to === id).map(([from]) => from));
  const rank = (n: LocalNeighbor) => (beside.includes(n.id) ? -1 : DIRECTION_ORDER.indexOf(n.direction));
  return [...new Set([...beside, ...targets, ...sources])]
    .filter((other) => other !== id && other.startsWith(kind))
    .map((other): LocalNeighbor => ({ id: other, direction: directionOf(targets.has(other), sources.has(other)) }))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, limit);
}
