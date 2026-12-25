/** gh api 호출. 값은 인자 배열로만 넘겨 셸을 거치지 않는다 */
import { execFileSync } from "node:child_process";

const TRIES = 3;
const PAUSE_MS = Number(process.env.CANARY_GH_PAUSE_MS ?? 5000);

const repo = () => {
  const name = process.env.GITHUB_REPOSITORY ?? "";
  if (!/^[\w.-]+\/[\w.-]+$/.test(name)) throw new Error("GITHUB_REPOSITORY 가 없습니다");
  return name;
};

const call = (args) => JSON.parse(execFileSync("gh", ["api", ...args], { encoding: "utf8" }));

/** 읽기. 잠깐의 실패는 다시 해 본다 */
export function read(route, query = {}) {
  const fields = Object.entries(query).flatMap(([key, value]) => ["-f", `${key}=${value}`]);
  for (let left = TRIES; ; left--) {
    try {
      return call(["--method", "GET", `repos/${repo()}/${route}`, ...fields]);
    } catch (error) {
      if (left <= 1) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE_MS);
    }
  }
}

/** 쓰기. 두 번 쓰지 않도록 다시 하지 않는다 */
export const write = (route, fields) =>
  call(["--method", "POST", `repos/${repo()}/${route}`, ...Object.entries(fields).flatMap(([key, value]) => ["-f", `${key}=${value}`])]);
