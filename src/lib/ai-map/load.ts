import fs from "node:fs";
import path from "node:path";
import { FIELDS } from "./fields";
import { parseField } from "./parse";
import { byRecent } from "./select";
import type { AiMap, FieldData, MapField } from "./types";

const DATA_DIR = path.join(process.cwd(), "content", "ai-map");

/** 파일 사이의 약속: 아는 분야, 겹치지 않는 id, 있는 도구를 가리키는 고르는 법 */
function crossCheck(fields: readonly FieldData[], problems: string[]) {
  const owner = new Map<string, string>();
  for (const { id, tools } of fields) {
    if (!FIELDS.some((f) => f.id === id)) problems.push(`${id}.json: 모르는 분야입니다. src/lib/ai-map/fields.ts 에 이름을 먼저 더하세요`);
    for (const tool of tools) {
      const first = owner.get(tool.id);
      if (first) problems.push(`${id}.json ${tool.id}: ${first}.json 과 id 가 겹칩니다`);
      else owner.set(tool.id, id);
    }
  }
  for (const { id, tools, picks } of fields) {
    for (const { situation, pick, alternative } of picks) {
      if (!tools.some((t) => t.id === pick)) problems.push(`${id}.json 고르는 법 "${situation}": pick ${pick} 이(가) 이 분야 tools 에 없습니다`);
      if (alternative && !owner.has(alternative)) problems.push(`${id}.json 고르는 법 "${situation}": alternative ${alternative} 이(가) 어느 분야에도 없습니다`);
    }
  }
}

/** 자료 폴더의 *.json 을 모두 읽는다. 파일을 더하면 분야가 늘어난다. 하나라도 틀리면 빌드를 멈춘다 */
export function loadMap(dir: string = DATA_DIR): AiMap {
  const problems: string[] = [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  const parsed = files.flatMap((file) => parseField(file, fs.readFileSync(path.join(dir, file), "utf8"), problems) ?? []);
  crossCheck(parsed, problems);
  if (problems.length > 0) {
    throw new Error(`AI 도구 지도 자료에서 문제 ${problems.length}건을 찾았습니다.\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  }
  const known = new Set(parsed.map((f) => f.id));
  const fields = FIELDS.flatMap(({ id, name, intent }): MapField[] => {
    const data = parsed.find((f) => f.id === id);
    if (!data) return [];
    return [{ ...data, name, intent, tools: byRecent(data.tools).map((t) => ({ ...t, also: t.also.filter((a) => known.has(a)) })) }];
  });
  const days = fields.flatMap((f) => f.tools.map((t) => t.verifiedAt)).sort();
  return { fields, checkedFrom: days[0] ?? "", checkedOn: days.at(-1) ?? "", toolCount: days.length };
}

let cached: AiMap | null = null;
/** 빌드 중에는 한 번만 읽고, 개발 중에는 자료를 고치면 바로 보이게 매번 읽는다 */
export function getAiMap(): AiMap {
  if (process.env.NODE_ENV !== "production") return loadMap();
  cached ??= loadMap();
  return cached;
}
