import { limitOf } from "./select";
import type { AiMap, MapField } from "./types";
import { briefsOf, toolHref, type ToolBrief } from "./view";

export interface ToolLink {
  id: string;
  name: string;
  href: string;
}

/** 고르는 법 한 줄을 화면에 바로 쓸 수 있게 편 것 */
export interface PickView {
  situation: string;
  why: string;
  tool: ToolLink;
  alternative: ToolLink | null;
  source: string;
  /** 근거가 벤치마크 순위표일 때, 그 벤치마크가 못 재는 것 */
  limit: { tool: ToolLink; misses: string } | null;
}

export interface FieldView {
  id: string;
  name: string;
  intent: string;
  summary: string;
  picks: PickView[];
}

export interface ExplorerData {
  fields: FieldView[];
  tools: ToolBrief[];
  checkedOn: string;
}

export function pickViews(map: AiMap, field: MapField): PickView[] {
  const linkOf = (id: string): ToolLink => {
    const home = map.fields.find((f) => f.tools.some((t) => t.id === id));
    const tool = home?.tools.find((t) => t.id === id);
    if (!home || !tool) throw new Error(`${field.id}.json 고르는 법이 가리키는 도구 ${id} 이(가) 없습니다`);
    return { id, name: tool.name, href: toolHref(home.id, id) };
  };
  return field.picks.map(({ situation, why, pick, alternative, source }) => {
    const limit = limitOf(map, field, source);
    return {
      situation, why, source,
      tool: linkOf(pick),
      alternative: alternative ? linkOf(alternative) : null,
      limit: limit && { tool: linkOf(limit.id), misses: limit.misses },
    };
  });
}

/** 전용 페이지가 브라우저로 보내는 전부. 도구의 자세한 설명은 넣지 않는다(고를 때 분야별 JSON 으로 받는다) */
export const explorerData = (map: AiMap): ExplorerData => ({
  fields: map.fields.map((f) => ({ id: f.id, name: f.name, intent: f.intent, summary: f.summary, picks: pickViews(map, f) })),
  tools: map.fields.flatMap(briefsOf),
  checkedOn: map.checkedOn,
});
