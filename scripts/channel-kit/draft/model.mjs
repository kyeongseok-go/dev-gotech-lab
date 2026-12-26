/**
 * 구독 중인 Codex 를 불러 정해진 형식(JSON)의 답을 받는다. API 키는 쓰지 않는다.
 * 글에 섞인 지시를 따르더라도 할 수 있는 일이 없도록, 셸과 파일과 웹 도구를 모두 끄고 새 빈 폴더에서 부른다.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const MODEL = "gpt-5.6-sol";
const EFFORT = "medium";
/** 한 번 기다리는 시간(ms) */
const LIMIT = 600_000;
const OFF = ["shell_tool", "unified_exec", "apps", "plugins", "multi_agent", "browser_use", "computer_use", "image_generation", "hooks", "memories", "skill_search"];
const ARGS = [
  "exec", "-m", MODEL, "--sandbox", "read-only", "--skip-git-repo-check", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--color", "never",
  "-c", `model_reasoning_effort="${EFFORT}"`, "-c", 'web_search="disabled"', "-c", "project_doc_max_bytes=0", ...OFF.flatMap((name) => ["--disable", name]),
];
/** 넘겨도 되는 환경 변수. 토큰이나 열쇠가 든 것까지 모두 넘기지 않는다 */
const PASSED = ["PATH", "HOME", "TMPDIR", "USER", "LOGNAME", "SHELL", "LANG", "LC_ALL", "LC_CTYPE", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "CODEX_HOME"];
const USED_UP = /usage limit|rate limit|quota|limit reached|too many requests|(?<![\d,])429\b/i;
const SPENT = /tokens used\s+([\d,]+)/g;

/** 이 실행에서 부른 횟수와 쓴 토큰. 구독 한도를 다른 일과 나눠 쓰므로 결과에 함께 적는다 */
let total = { calls: 0, tokens: 0 };
export const used = () => total;

/** 모델이 쓸 수 있는 답을 주지 못했다 */
export class NoAnswer extends Error {
  name = "NoAnswer";
}
/** 구독 한도가 끝났다. 나중에 다시 하면 된다 */
export class UsedUp extends NoAnswer {
  name = "UsedUp";
}

const running = new Set();
/** 새 묶음으로 띄웠으므로 모델 프로그램이 다시 띄운 것까지 함께 끝낸다 */
function stop(child) {
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch (error) {
    if (error.code !== "ESRCH") throw error; // 이미 끝났다
  }
}
/** 중간에 멈추면 여러 채널을 함께 검토하던 것까지 모두 끝낸다 */
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => { running.forEach(stop); process.exit(130); });

function run(args, prompt, cwd, limit) {
  return new Promise((resolve, reject) => {
    const env = Object.fromEntries(PASSED.filter((name) => name in process.env).map((name) => [name, process.env[name]]));
    const child = spawn("codex", args, { cwd, env, detached: true, stdio: ["pipe", "pipe", "pipe"] });
    const said = [];
    const timer = setTimeout(() => { stop(child); reject(new NoAnswer(`모델이 ${limit / 1000}초 안에 끝나지 않았습니다`)); }, limit);
    const done = () => { clearTimeout(timer); running.delete(child); };
    running.add(child);
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => said.push(data));
    child.on("error", (error) => { done(); reject(new NoAnswer(`모델(codex)을 실행하지 못했습니다: ${error.code}`)); });
    child.on("close", (code) => { done(); resolve({ code, said: Buffer.concat(said).toString("utf8") }); });
    child.stdin.on("error", (error) => said.push(Buffer.from(error.code ?? ""))); // 읽기 전에 끝난 까닭은 끝값으로 안다
    child.stdin.end(prompt);
  });
}

/** 답 하나. 한도가 끝났으면 UsedUp, 그 밖의 실패는 NoAnswer */
export async function ask(prompt, schema, { limit = LIMIT } = {}) {
  const [empty, beside] = ["ask-", "answer-"].map((name) => mkdtempSync(path.join(os.tmpdir(), name)));
  try {
    const [form, answer] = ["schema.json", "answer.json"].map((name) => path.join(beside, name));
    writeFileSync(form, JSON.stringify(schema));
    const { code, said } = await run([...ARGS, "--output-schema", form, "-o", answer, "-"], prompt, empty, limit);
    // 기록에 되풀이된 글 속의 'rate limit' 이나 숫자를 읽지 않는다
    const log = said.replaceAll(prompt.trim(), "");
    total = { calls: total.calls + 1, tokens: total.tokens + Number([...log.matchAll(SPENT)].at(-1)?.[1].replaceAll(",", "") ?? 0) };
    const text = existsSync(answer) ? readFileSync(answer, "utf8") : "";
    if (code || !text.trim()) {
      const again = log.match(/try again at ([^.\n]+)/i)?.[1];
      if (USED_UP.test(log)) throw new UsedUp(`모델의 구독 한도가 끝났습니다. ${again ? `${again} 뒤에` : "나중에"} 다시 실행하세요`);
      throw new NoAnswer(`모델이 답하지 못했습니다(${code})`);
    }
    return parsed(text);
  } finally {
    for (const folder of [empty, beside]) rmSync(folder, { recursive: true, force: true });
  }
}

function parsed(text) {
  let found = null;
  try {
    found = JSON.parse(text);
  } catch (error) {
    throw new NoAnswer("모델의 답이 정한 형식이 아닙니다", { cause: error });
  }
  if (!found || typeof found !== "object" || Array.isArray(found)) throw new NoAnswer("모델의 답이 정한 형식이 아닙니다");
  return found;
}
