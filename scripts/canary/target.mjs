#!/usr/bin/env node
/**
 * 무엇을 기준으로 확인할지 정한다. GITHUB_OUTPUT 에 deployed(true/false)와 sha 를 쓴다.
 *
 * - 카드뉴스 워크플로는 새 카드가 없으면 배포하지 않고 성공으로 끝난다. 그날은 확인하지 않는다.
 * - 기준은 "끝난 배포 가운데 가장 새로운 커밋"이다. main 을 그대로 쓰면 아직 배포 중인 글을 없다고 하고,
 *   방금 끝난 실행의 커밋만 쓰면 늦게 끝난 옛 배포가 새 글을 덮은 것(2026-12-23, 32분 동안 404)을 놓친다.
 */
import { appendFileSync } from "node:fs";
import { read } from "./gh.mjs";

const CARD_WORKFLOW = "card-news-daily.yml";
const CARD_BOT_EMAIL = "41898282+github-actions[bot]@users.noreply.github.com";

/** 배포 작업이나 단계가 건너뛰어졌는가. 이름이 바뀌어 못 찾으면 배포한 것으로 보고 확인한다 */
function skippedDeploy(runId) {
  // 작업째 건너뛰면 단계 목록이 비므로 작업 이름도 함께 본다
  const parts = read(`actions/runs/${runId}/jobs`).jobs.flatMap((job) => [job, ...(job.steps ?? [])]);
  const deploys = parts.filter((part) => part.name?.includes("배포"));
  return deploys.length > 0 && deploys.every((part) => part.conclusion === "skipped");
}

const lastSuccess = (workflow, query = {}) =>
  read(`actions/workflows/${workflow}/runs`, { branch: "main", status: "success", per_page: 1, ...query }).workflow_runs[0];

/** 카드뉴스는 실행 도중에 커밋을 만든다. 끝난 실행이 올린 마지막 커밋을 찾는다 */
function lastCardCommit() {
  const run = lastSuccess(CARD_WORKFLOW);
  return run && read("commits", { sha: "main", author: CARD_BOT_EMAIL, until: run.updated_at, per_page: 1 })[0]?.sha;
}

function newest(a, b) {
  if (!a || !b || a === b) return a ?? b;
  return read(`compare/${a}...${b}`).status === "ahead" ? b : a;
}

function main() {
  const { RUN_ID = "", RUN_PATH = "", GITHUB_OUTPUT } = process.env;
  const output = (text) => (GITHUB_OUTPUT ? appendFileSync(GITHUB_OUTPUT, `${text}\n`) : undefined);
  if (RUN_ID && !/^\d+$/.test(RUN_ID)) throw new Error("RUN_ID 는 숫자여야 합니다");
  if (RUN_PATH.endsWith(CARD_WORKFLOW) && skippedDeploy(RUN_ID)) {
    console.log("새 카드가 없어 배포하지 않은 날이다. 확인하지 않는다");
    return output("deployed=false");
  }
  const sha = newest(lastSuccess("ci.yml", { event: "push" })?.head_sha, lastCardCommit());
  if (!/^[0-9a-f]{40}$/.test(sha ?? "")) throw new Error("배포된 커밋을 찾지 못했습니다");
  console.log(`기준 커밋 ${sha}`);
  output(`deployed=true\nsha=${sha}`);
}

main();
