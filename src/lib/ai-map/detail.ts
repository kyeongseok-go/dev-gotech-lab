import type { RelatedPost } from "./post-links";
import type { Tool } from "./types";

/** /ai-map/<분야>/data.json 의 모양 */
export interface FieldDetail {
  tools: Tool[];
  posts: RelatedPost[];
}

const waiting = new Map<string, Promise<FieldDetail>>();

/** 한 분야의 자세한 설명을 한 번만 받는다. 실패하면 다음에 다시 받을 수 있게 비운다 */
export function loadDetail(field: string): Promise<FieldDetail> {
  const known = waiting.get(field);
  if (known) return known;
  const request = fetch(`/ai-map/${field}/data.json`).then(async (res) => {
    if (!res.ok) throw new Error(`${field} 분야 설명을 받지 못했습니다 (HTTP ${res.status})`);
    return (await res.json()) as FieldDetail;
  });
  waiting.set(field, request);
  request.catch(() => waiting.delete(field));
  return request;
}
