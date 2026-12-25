#!/usr/bin/env node
/** 실패를 이슈로 알린다. 열려 있는 이슈가 있으면 새로 열지 않고 댓글을 단다. 되돌리기는 사람이 한다 */
import { existsSync, readFileSync } from "node:fs";
import { read, write } from "./gh.mjs";

const TITLE = "배포 뒤 확인 실패: 운영 주소에서 열리지 않는 화면이 있다";
/** 공개 저장소라 누구나 같은 제목을 쓸 수 있다. 이 워크플로가 연 것만 찾는다 */
const AUTHOR = "github-actions[bot]";

const { SHA = "", REPORT_FILE = "", GITHUB_REPOSITORY = "", GITHUB_RUN_ID = "" } = process.env;
const failures = existsSync(REPORT_FILE) ? readFileSync(REPORT_FILE, "utf8") : "- 확인 스크립트가 결과를 남기지 못했습니다\n";
const facts = `기준 커밋: ${SHA}
실행 기록: https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}

${failures}`;
const help = `
### 되돌리는 법
자동으로 되돌리지 않습니다.
1. 다시 배포하면 풀리는 경우가 많습니다: Actions → CI → 가장 최근 main 실행 → Re-run all jobs
2. 새 판이 문제면 \`npx wrangler deployments list\` 로 직전 버전을 찾아 \`npx wrangler rollback <version-id>\`
3. 고친 뒤 Actions → "배포 뒤 확인" → Run workflow 로 다시 보고, 정상이면 이 이슈를 닫습니다`;

const open = read("issues", { state: "open", creator: AUTHOR, per_page: 100 }).find((issue) => issue.title === TITLE && !issue.pull_request);
const written = open
  ? write(`issues/${open.number}/comments`, { body: `다시 실패했습니다.\n\n${facts}` })
  : write("issues", { title: TITLE, body: `${facts}${help}`, "labels[]": "bug" });
console.log(written.html_url);
