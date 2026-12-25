/**
 * bun compile 해설 글의 둘째 도판. 짧은 코드를 bun run, JIT 실행 파일, 기계어로 돌린 결과다.
 * 적어 둔 출력에 없는 것(JIT 실행 파일의 경고 수 같은 것)은 비워 두고 말하지 않는다.
 */
export type WayId = "run" | "jit" | "native";

export interface BuildStage {
  isStopped: boolean;
  /** 멈췄을 때의 오류 번호 */
  detail?: string;
  warnings?: number;
}

export interface RunStage {
  output: string;
  isError: boolean;
}

export interface Way {
  id: WayId;
  name: string;
  /** null 이면 빌드 단계가 없다 */
  build: BuildStage | null;
  /** null 이면 빌드가 멈춰 실행할 파일이 없다 */
  run: RunStage | null;
}

interface Fix {
  flag: string;
  output: string;
  explain: string;
}

export interface CodeCase {
  id: string;
  name: string;
  code: string;
  /** bun run 의 출력 */
  expected: string;
  jit: RunStage;
  native: { build: BuildStage; run: RunStage | null };
  explain: string;
  /** 고친 결과를 직접 돌려 본 조각에만 있다 */
  fix?: Fix;
}

const prints = (output: string): RunStage => ({ output, isError: false });
const fails = (output: string): RunStage => ({ output, isError: true });
const stops = (detail: string) => ({ build: { isStopped: true, detail }, run: null });
const builds = (warnings: number, run: RunStage) => ({ build: { isStopped: false, warnings }, run });

export const CASES: readonly CodeCase[] = [
  {
    id: "type-error", name: "타입 오류", expected: "3000", jit: prints("3000"), native: stops("TS2322"),
    code: 'const port: number = "3000";\nconsole.log(port);',
    explain: "숫자라고 적은 자리에 글자를 넣었어요. 기계어로 만들 때만 이 오류로 빌드가 멈췄어요.",
  },
  {
    id: "wrong-type", name: "타입과 다른 값", expected: "6 21", jit: prints("6 21"), native: builds(0, prints("6 21")),
    code: 'const double = (n: number) => n * 2;\nconst body: any = JSON.parse(\'{"visits":"3","page":"2"}\');\nconsole.log(double(body.visits), (body.page as number) + 1);',
    explain: "숫자라고 적은 자리에 JSON의 글자가 들어왔지만 세 방식의 답이 같았어요.",
  },
  {
    id: "patch-always", name: "push 바꿔치기", expected: "1", jit: prints("1"), native: stops("TS100014"),
    code: "Array.prototype.push = function () { return 0; };\nconst a = [1];\na.push(2);\nconsole.log(a.length);",
    explain: "실행 파일 안에서는 내장 메서드를 바꿀 수 없어요. 늘 실행되는 줄이라 빌드에서 걸렸어요.",
  },
  {
    id: "patch-maybe", name: "조건 따라 map 바꿔치기", expected: "2,4", jit: prints("2,4"), native: builds(1, fails("TypeError")),
    code: "if (process.argv.length > 0) {\n  const old = Array.prototype.map;\n  Array.prototype.map = function (...a) { return old.apply(this, a); };\n}\nconsole.log([1, 2].map((x) => x * 2).join());",
    explain: "빌드는 경고 하나를 남기고 끝났어요. 실행하다 바꿔치는 줄에 닿자 오류가 났어요.",
  },
  {
    id: "late-import", name: "나중에 놓은 파일 import", expected: "나중에 놓은 파일", jit: prints("나중에 놓은 파일"), native: builds(1, fails("ERR_MODULE_NOT_FOUND")),
    code: 'const path = process.cwd() + "/late.js";\nconsole.log((await import(path)).default);',
    explain: "실행 파일에 들어 있지 않은 코드라 불러오지 못했어요. 빌드할 때 경고가 하나 나왔어요.",
    fix: { flag: "--aot-allow-code-from-disk", output: "나중에 놓은 파일", explain: "옵션을 붙이니 바깥 파일을 불러왔어요. 대신 실행 파일이 61.9MB에서 68.4MB로 커졌어요." },
  },
  {
    id: "side-file", name: "옆에 둔 파일 읽기", expected: "안녕", jit: fails("ENOENT"), native: builds(1, fails("ENOENT")),
    code: 'const file = new URL("./t.txt", import.meta.url);\nconsole.log(fs.readFileSync(file, "utf8").trim());',
    explain: "두 실행 파일 모두 옆에 둔 글 파일을 찾지 못했어요. 기계어로 만들 때는 경고가 하나 나왔어요.",
    fix: { flag: "--asset ./t.txt", output: "안녕", explain: "기계어 실행 파일에 글 파일을 함께 넣으니 읽혔어요. JIT 실행 파일에는 이 옵션을 시험하지 않았어요." },
  },
  {
    id: "dotenv", name: ".env 읽기", expected: "from-dotenv", jit: prints("from-dotenv"), native: builds(0, prints("undefined")),
    code: "// .env 파일: SECRET=from-dotenv\nconsole.log(process.env.SECRET);",
    explain: "빌드도 되고 실행도 되는데 값만 비어 있어요. 경고도 없었어요.",
  },
  {
    id: "macro", name: "매크로", expected: "빌드할 때", jit: prints("빌드할 때"), native: stops("TS100053"),
    code: 'import { now } from "./m.ts" with { type: "macro" };\nconsole.log(now());',
    explain: "빌드할 때 코드를 미리 돌리는 매크로는 꺼져 있다며 빌드가 멈췄어요.",
  },
];

export const WAY_NAMES: Readonly<Record<WayId, string>> = { run: "bun run", jit: "JIT 실행 파일", native: "기계어" };

export function waysOf({ id, expected, jit, native, fix }: CodeCase, isFixed: boolean): readonly Way[] {
  if (isFixed && !fix) throw new Error(`재지 않은 결과입니다: ${id} 를 고친 뒤`);
  const after = isFixed && fix ? { build: { isStopped: false }, run: prints(fix.output) } : native;
  return [
    { id: "run", name: WAY_NAMES.run, build: null, run: prints(expected) },
    { id: "jit", name: WAY_NAMES.jit, build: { isStopped: false }, run: jit },
    { id: "native", name: WAY_NAMES.native, ...after },
  ];
}

export type Verdict = "same" | "build-stop" | "run-error" | "silent";
export const VERDICTS: Readonly<Record<Verdict, string>> = { same: "그대로", "build-stop": "빌드가 멈춤", "run-error": "실행 중 오류", silent: "조용히 달라짐" };

/** bun run 과 견준 판정 */
export function verdictOf({ expected }: CodeCase, { run }: Way): Verdict {
  if (!run) return "build-stop";
  if (run.isError) return "run-error";
  return run.output === expected ? "same" : "silent";
}

export const explainCase = ({ explain, fix }: CodeCase, isFixed: boolean) => (isFixed && fix ? fix.explain : explain);

/** 도판과 RSS에 늘 적는 잰 조건 */
export const WAYS_NOTE = "Bun 1.5.0, 인텔 맥에서 짧은 코드로 직접 돌린 결과예요.";
export const WAYS_COLUMNS = ["코드", WAY_NAMES.run, WAY_NAMES.jit, "기계어 빌드", "기계어 실행", "기계어, 옵션을 붙이면"];

/** 표 한 줄. 마지막 칸은 고쳐서 다시 돌려 본 결과다 */
export function wayRow({ name, expected, jit, native: { build, run }, fix }: CodeCase): string[] {
  const buildText = build.isStopped ? `멈춤 ${build.detail}` : `됨, 경고 ${build.warnings}`;
  return [name, expected, jit.output, buildText, run?.output ?? "없음", fix ? `${fix.flag}: ${fix.output}` : "해 보지 않음"];
}
