/** Rattle 해설 글의 도판이 쓰는 계산. 화면에 나오는 판정과 개수는 모두 여기서 실제로 계산한다. */

/** u8 하나가 가질 수 있는 값의 수 */
export const SIDE = 256;
export const CELL_COUNT = SIDE * SIDE;

export type Pair = readonly [a: number, b: number];
type U8Fn = (a: number, b: number) => number;

/** u8 로 넘친 값을 접는다. Rust 의 릴리스 빌드(기본 설정)와 같은 동작이다 */
const wrap = (value: number) => value % SIDE;
const half = (value: number) => Math.floor(value / 2);

/* ── 도판 1: 평균 함수와 테스트 ─────────────────────────── */

/** 바라는 답: 넘치지 않게 더해서 2로 나눈 몫 */
export const trueAverage: U8Fn = (a, b) => half(a + b);

export interface AverageVersion {
  name: string;
  code: string;
  run: U8Fn;
}

export const AVERAGES: readonly AverageVersion[] = [
  { name: "흔한 코드", code: "(a + b) / 2", run: (a, b) => half(wrap(a + b)) },
  { name: "먼저 나눈 코드", code: "a / 2 + b / 2", run: (a, b) => half(a) + half(b) },
  { name: "고친 코드", code: "a / 2 + b / 2 + (a & b & 1)", run: (a, b) => half(a) + half(b) + (a & b & 1) },
];

/** 이미 짜여 있던 테스트. 세 코드 모두 통과한다 */
export const FIRST_TESTS: readonly Pair[] = [[0, 0], [10, 20], [100, 50]];

export interface TestResult {
  input: Pair;
  got: number;
  want: number;
  isPass: boolean;
}

export function runTest(run: U8Fn, input: Pair): TestResult {
  const got = run(...input);
  const want = trueAverage(...input);
  return { input, got, want, isPass: got === want };
}

const cellOf = ([a, b]: Pair) => a * SIDE + b;
export const pairOf = (cell: number): Pair => [Math.floor(cell / SIDE), cell % SIDE];

/** 새 입력을 더한 목록을 돌려준다. 이미 본 칸은 다시 세지 않는다 */
export function addTests(tests: readonly Pair[], added: readonly Pair[]): readonly Pair[] {
  return [...new Map([...tests, ...added].map((pair) => [cellOf(pair), pair])).values()];
}

/** 65,536칸을 모두 계산해 틀린 칸의 번호를 a, b 순서로 돌려준다 */
export function wrongCells(run: U8Fn): readonly number[] {
  return Array.from({ length: CELL_COUNT }, (_, cell) => cell).filter((cell) => !runTest(run, pairOf(cell)).isPass);
}

/** 같은 씨앗이면 같은 입력이 나온다(mulberry32) */
export function sampleTests(seed: number, count: number, below: number): readonly Pair[] {
  const next = (n: number) => {
    const s = (seed * 7919 + n + 1) * 0x6d2b79f5;
    const x = Math.imul(s ^ (s >>> 15), 1 | s);
    const y = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((y ^ (y >>> 14)) >>> 0) / 2 ** 32;
  };
  return Array.from({ length: count }, (_, i) => [Math.floor(next(i * 2) * below), Math.floor(next(i * 2 + 1) * below)] as const);
}

/* ── 도판 2: 약속(계약) 고르기 ───────────────────────────── */

export type PromiseId = "either" | "atLeast";

export interface ContractPromise {
  id: PromiseId;
  label: string;
  /** Rattle 안내서의 표기를 따라 적은 조항 */
  clause: string;
  holds: (x: number, y: number, result: number) => boolean;
}

export const PROMISES: readonly ContractPromise[] = [
  { id: "either", label: "결과는 둘 중 하나", clause: "(result ≡ x) ⊎ (result ≡ y)", holds: (x, y, r) => r === x || r === y },
  { id: "atLeast", label: "결과는 둘보다 작지 않음", clause: "(x ≤ result) × (y ≤ result)", holds: (x, y, r) => x <= r && y <= r },
];

export interface Candidate {
  name: string;
  code: string;
  run: U8Fn;
}

export const CANDIDATES: readonly Candidate[] = [
  { name: "큰 값", code: "if x < y { y } else { x }", run: (x, y) => (x < y ? y : x) },
  { name: "작은 값", code: "if x < y { x } else { y }", run: (x, y) => (x < y ? x : y) },
  { name: "늘 앞의 값", code: "x", run: (x) => x },
  { name: "늘 255", code: "255", run: () => 255 },
  { name: "넘치면 접히는 합", code: "x.wrapping_add(y)", run: (x, y) => wrap(x + y) },
];

export interface CounterExample {
  input: Pair;
  got: number;
}

/** 고른 약속을 어기는 첫 입력을 찾는다. 65,536칸에서 하나도 없으면 null */
export function findBreach(run: U8Fn, picked: readonly PromiseId[]): CounterExample | null {
  const promises = PROMISES.filter(({ id }) => picked.includes(id));
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const [x, y] = pairOf(cell);
    const got = run(x, y);
    if (promises.some(({ holds }) => !holds(x, y, got))) return { input: [x, y], got };
  }
  return null;
}

/** 정말 큰 값을 돌려주는 구현인지. 계약과 상관없이 따로 확인한다 */
export const isReallyMax = (run: U8Fn): boolean =>
  Array.from({ length: CELL_COUNT }, (_, cell) => pairOf(cell)).every(([x, y]) => run(x, y) === Math.max(x, y));
