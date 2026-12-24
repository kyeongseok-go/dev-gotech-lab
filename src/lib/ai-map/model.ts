import { buildMapModel, type MapModel, type PillarInput, type PointInput } from "@/lib/graph/home-model";
import { picksForHome } from "./select";
import type { AiMap, Kind, MapField } from "./types";
import { KIND_NAME, markOf, toolHref, type ToolBrief } from "./view";

/** 홈에 거는 도구 수의 상한. 분야가 늘면 분야마다 덜 싣는다 */
const HOME_POINTS = 50;
const PER_FIELD_MAX = 4;
export const homeCount = (map: AiMap) => Math.min(PER_FIELD_MAX, Math.max(1, Math.floor(HOME_POINTS / Math.max(1, map.fields.length))));

/** 기둥 = 분야, 높이 = 실린 도구 수 */
const toPillar = ({ id, name, summary, tools }: MapField): PillarInput => ({ id, name, value: tools.length, blurb: summary });

/** 점 = 도구. 자기 분야 기둥에 매달리고, 함께 걸리는 분야로 실이 간다 */
export const toPoint = (field: string, tool: { id: string; name: string; maker: string; kind: Kind; also: string[] }): PointInput => ({
  id: tool.id, title: tool.name, note: `${KIND_NAME[tool.kind]} · ${tool.maker}`, mark: markOf(tool.kind), pillars: [field, ...tool.also], href: toolHref(field, tool.id),
});

/** 모든 도구를 거는 모형. 짧은 정보만으로 만들 수 있어 브라우저도 좌표를 따로 받지 않고 같은 모형을 얻는다 */
export const fullModel = (fields: readonly { id: string; name: string; summary: string }[], tools: readonly ToolBrief[]): MapModel =>
  buildMapModel(
    fields.map(({ id, name, summary }) => ({ id, name, value: tools.filter((t) => t.field === id).length, blurb: summary })),
    tools.map((t) => toPoint(t.field, t)),
  );

export const homeModel = (map: AiMap): MapModel =>
  buildMapModel(map.fields.map(toPillar), map.fields.flatMap((f) => picksForHome(f, homeCount(map)).map((t) => toPoint(f.id, t))));
