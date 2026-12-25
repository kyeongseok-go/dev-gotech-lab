#!/usr/bin/env node
/**
 * AI 도구 지도에서 원문을 다시 봐야 할 도구를 고른다. 자료 파일은 고치지 않는다(판 번호가 문장 속에 있어 잘못 바꾸기 쉽다).
 *   node scripts/ai-map-refresh/check.mjs [--json] [--limit 10] [--dir content/ai-map]
 * 끝값: 0 모두 확인함(변화가 있어도 0) / 2 확인하지 못한 저장소가 있음 / 1 자료나 선택지가 틀려 돌지 못함
 * GitHub 저장소는 gh 로그인으로 묻고, 저장소가 없는 도구는 웹을 긁지 않고 확인한 날이 오래된 순서로 차례만 정한다.
 * 다시 본 도구는 변화가 없어도 verifiedAt 을 그날로 바꿔야 차례가 넘어간다.
 * renovate 같은 의존성 도구는 설정 파일의 판을 스스로 바꾸는 일이라, 문장 속 판·라이선스·보관 여부를 사람에게 알리는 이 일과 맞지 않는다.
 */
import path from "node:path";
import { parseArgs } from "node:util";
import { collect } from "./collect.mjs";
import { loadTools } from "./load.mjs";
import { buildReport, toText } from "./report.mjs";
import { dayOf } from "./rules.mjs";

const EXIT = { ok: 0, broken: 1, partial: 2 };

async function main() {
  const { values } = parseArgs({
    options: {
      json: { type: "boolean", default: false },
      limit: { type: "string", default: "10" },
      dir: { type: "string", default: path.join(import.meta.dirname, "../../content/ai-map") },
    },
  });
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("--limit 은 1 이상의 정수여야 합니다");
  const rows = await collect(await loadTools(values.dir));
  const report = buildReport({ rows, today: dayOf(new Date()), limit });
  console.log(values.json ? JSON.stringify(report, null, 2) : toText(report));
  return report.counts.failed > 0 ? EXIT.partial : EXIT.ok;
}

main().then(
  (code) => { process.exitCode = code; },
  (error) => {
    console.error(`AI 도구 지도를 확인하지 못했습니다: ${error.message}`);
    process.exitCode = EXIT.broken;
  },
);
