#!/usr/bin/env node
/**
 * 배포 뒤 확인 — 운영 주소가 저장소에 있는 글과 카드를 실제로 보여 주는지 읽기만 하며 본다.
 *
 *   node scripts/canary/check.mjs                         지금 폴더의 글과 카드를 기준으로 운영을 확인
 *   node scripts/canary/check.mjs --path /no-such-page    주소를 더해 본다(실패를 잡는지 볼 때)
 *   옵션: --root <기준 폴더> --base <주소> --attempts <횟수> --wait <초> --report <실패를 적을 파일>
 *
 * 배포 직후에는 이전 판이 보이거나 잠깐 실패할 수 있어, 실패한 주소만 간격을 두고 다시 본다.
 * 끝값: 0 모두 정상, 1 끝까지 실패한 주소가 있음, 2 확인을 시작하지 못함
 */
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { expectedTargets } from "./expect.mjs";

const AT_ONCE = 5;
const TIMEOUT_MS = 20_000;
const MAX_LISTED = 3;

/** 응답이 기대와 다르면 이유를, 맞으면 null 을 돌려준다 */
export function problemOf({ route, kind, contains }, status, body) {
  if (status !== 200) return `HTTP ${status}`;
  if (kind === "page") {
    const canonical = body.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (!canonical) return "내용이 비었거나 다른 화면이다(canonical 없음)";
    const shown = new URL(canonical).pathname;
    if (shown !== route) return `다른 화면이 나온다(${shown})`;
  }
  const missing = contains.filter((text) => !body.includes(text));
  if (missing.length === 0) return null;
  const rest = missing.length > MAX_LISTED ? ` 외 ${missing.length - MAX_LISTED}개` : "";
  return `빠진 것 ${missing.length}개: ${missing.slice(0, MAX_LISTED).join(", ")}${rest}`;
}

async function look(base, target) {
  try {
    const res = await fetch(base + target.route, {
      headers: { "user-agent": "gotechy-canary", "cache-control": "no-cache" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return problemOf(target, res.status, await res.text());
  } catch (error) {
    return `응답 없음(${error.cause?.code ?? error.name})`;
  }
}

/** 한 번에 AT_ONCE 개씩만 보고, 실패한 것만 { target, problem } 으로 돌려준다 */
async function sweep(base, targets) {
  const failed = [];
  for (let i = 0; i < targets.length; i += AT_ONCE) {
    const group = targets.slice(i, i + AT_ONCE);
    const problems = await Promise.all(group.map((target) => look(base, target)));
    failed.push(...group.flatMap((target, k) => (problems[k] ? [{ target, problem: problems[k] }] : [])));
  }
  return failed;
}

export async function checkSite({ base, targets, attempts, waitMs, log = console.log }) {
  let failed = targets.map((target) => ({ target, problem: "" }));
  for (let round = 1; round <= attempts; round++) {
    if (round > 1) await new Promise((resolve) => setTimeout(resolve, waitMs));
    const total = failed.length;
    failed = await sweep(base, failed.map(({ target }) => target));
    log(`${round}번째: ${total}개 중 ${total - failed.length}개 정상`);
    for (const { target, problem } of failed) log(`  ${target.route} → ${problem}`);
    if (failed.length === 0) break;
  }
  return failed.map(({ target, problem }) => ({ route: target.route, problem }));
}

function readOptions() {
  const { values } = parseArgs({
    options: {
      root: { type: "string", default: "." },
      base: { type: "string", default: "https://dev-gotech-lab.kugll9606.workers.dev" },
      path: { type: "string", multiple: true, default: [] },
      attempts: { type: "string", default: "6" },
      wait: { type: "string", default: "20" },
      report: { type: "string" },
    },
  });
  const [attempts, wait] = [Number(values.attempts), Number(values.wait)];
  if (!Number.isInteger(attempts) || attempts < 1) throw new Error("--attempts 는 1 이상의 정수로 적어 주세요");
  if (!(wait >= 0)) throw new Error("--wait 는 0 이상의 초로 적어 주세요");
  const added = values.path.map((route) => ({ route, kind: "page", contains: [] }));
  return {
    base: values.base.replace(/\/$/, ""),
    targets: [...expectedTargets(values.root), ...added],
    attempts,
    waitMs: wait * 1000,
    report: values.report,
  };
}

async function main() {
  let options;
  try {
    options = readOptions();
  } catch (error) {
    console.error(`확인을 시작하지 못했습니다: ${error.message}`);
    process.exit(2);
  }
  const failed = await checkSite(options);
  if (failed.length === 0) return console.log(`✓ ${options.targets.length}개 주소 모두 정상`);
  if (options.report) writeFileSync(options.report, failed.map(({ route, problem }) => `- \`${route}\` → ${problem}\n`).join(""));
  console.error(`✗ ${failed.length}개 주소가 끝까지 실패했습니다`);
  process.exit(1);
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) await main();
