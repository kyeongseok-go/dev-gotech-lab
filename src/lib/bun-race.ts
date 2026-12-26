/**
 * bun compile 해설 글의 첫 도판 계산. 서버를 띄운 순간부터 n초까지 처리한 요청 수이고, 다섯 번 잰 가운데 값이다.
 * 잰 점만 쓴다. 점과 점 사이나 15초 뒤를 어림하지 않는다.
 */
export type RaceMode = "native" | "jit" | "bytecode";
export type ServerId = "fastify" | "express" | "hono";

export interface Server {
  id: ServerId;
  name: string;
  counts: Readonly<Record<RaceMode, readonly number[]>>;
}

export const LAST_SECOND = 15;
/** 표와 눈금에 적는 초 */
export const RACE_SECONDS = [1, 5, 10, 15] as const;
export const MODE_NAMES: Readonly<Record<RaceMode, string>> = { native: "기계어", jit: "JIT 실행 파일", bytecode: "JIT + --bytecode" };
const MODES: readonly RaceMode[] = ["native", "jit", "bytecode"];

export const SERVERS: readonly Server[] = [
  {
    id: "fastify", name: "Fastify",
    counts: {
      jit: [7946, 18227, 31944, 46100, 61634, 76943, 92523, 109071, 125192, 141542, 158069, 174188, 190401, 206685, 222788],
      bytecode: [8465, 19675, 35451, 51467, 68370, 85284, 102353, 119233, 135928, 153092, 168931, 185469, 201978, 218791, 235503],
      native: [13248, 26643, 39184, 52689, 65853, 79506, 92795, 106489, 119909, 133715, 147374, 160982, 174638, 187698, 201055],
    },
  },
  {
    id: "express", name: "Express",
    counts: {
      jit: [6026, 14596, 25682, 37432, 49719, 61787, 75138, 87478, 100446, 113274, 126039, 139017, 151890, 164629, 177620],
      bytecode: [6140, 14917, 24966, 36388, 48778, 60738, 73870, 86312, 99068, 111873, 124586, 137426, 150120, 162000, 174877],
      native: [11169, 22684, 34447, 45676, 57307, 68544, 80291, 91729, 103551, 116441, 129226, 141628, 153531, 165369, 176780],
    },
  },
  {
    id: "hono", name: "Hono",
    counts: {
      jit: [13832, 29177, 46086, 62390, 79567, 96483, 113347, 129546, 146454, 163273, 180339, 197344, 214299, 232180, 250784],
      bytecode: [13556, 28329, 44067, 59835, 75882, 91659, 107720, 124181, 140264, 156805, 182121, 200519, 217636, 235529, 254297],
      native: [15652, 31629, 49242, 64590, 81385, 98523, 115186, 134769, 154371, 174056, 198391, 218668, 239423, 259917, 279991],
    },
  },
];

export const inCount = (count: number) => `${count.toLocaleString("en-US")}개`;

export interface Lane {
  id: RaceMode;
  name: string;
  count: number;
  /** 줄의 폭에 대한 백분율. 100%는 그 서버의 15초 최댓값이다 */
  share: number;
  isAhead: boolean;
  /** 지나온 초마다의 자리 */
  marks: readonly number[];
}

export function lanesAt({ counts }: Server, second: number, withBytecode: boolean): readonly Lane[] {
  const top = Math.max(...MODES.map((mode) => counts[mode][LAST_SECOND - 1]));
  const shown = withBytecode ? MODES : MODES.slice(0, 2);
  const best = Math.max(...shown.map((mode) => counts[mode][second - 1]));
  return shown.map((id) => {
    const marks = counts[id].slice(0, second).map((count) => (count / top) * 100);
    const count = counts[id][second - 1];
    return { id, name: MODE_NAMES[id], count, share: marks[second - 1], isAhead: count === best, marks };
  });
}

/** 밀대가 읽어 주는 한 줄의 값 */
export const laneText = ({ name, count, isAhead }: Lane) => `${name} ${inCount(count)}${isAhead ? " 앞섬" : ""}`;

/** 같은 초에 기계어가 더 처리한 요청 수. 음수면 JIT이 더 처리했다 */
export const gaps = ({ counts }: Server) => counts.native.map((count, i) => count - counts.jit[i]);

/** 기계어를 처음 앞지른 초. 15초 안에 없으면 null */
export function overtakenAt({ counts }: Server, mode: "jit" | "bytecode"): number | null {
  const index = counts[mode].findIndex((count, i) => count > counts.native[i]);
  return index < 0 ? null : index + 1;
}

const NATIVE_LEADS = "기계어가 앞서 있어요.";
const CLOSE = "다섯 번의 결과가 서로 겹쳐요.";
/** 앞질린 뒤에 적는 한 줄 */
const AFTER: Readonly<Record<ServerId, string>> = {
  fastify: "JIT이 앞질렀어요. 앞지른 때는 잴 때마다 달랐어요.",
  express: `이제 막 JIT이 앞질렀어요. ${CLOSE}`,
  hono: `15초 안에는 따라잡히지 않았어요. 다만 ${CLOSE}`,
};

/** 막대 아래의 한 줄. 값이 아니라 판정이 바뀔 때만 달라져서, 돌려 보는 동안 화면 낭독기가 초마다 읽지 않는다 */
export function explainRace(server: Server, second: number, withBytecode: boolean): string {
  const jitAt = overtakenAt(server, "jit");
  const isNativeAhead = jitAt !== null && second < jitAt;
  const verdict = isNativeAhead ? NATIVE_LEADS : AFTER[server.id];
  if (!withBytecode) return verdict;
  const bytecodeAt = overtakenAt(server, "bytecode");
  if (bytecodeAt === null || second < bytecodeAt) return `${verdict} --bytecode를 붙인 쪽도 기계어 뒤에 있어요.`;
  return `${isNativeAhead ? "옵션을 붙이지 않은 JIT보다는 기계어가 앞서 있어요." : verdict} --bytecode를 붙인 쪽은 ${bytecodeAt}초부터 기계어를 앞섰어요.`;
}

/** 스크립트가 꺼졌을 때 서버마다 적는 한 줄 */
export const VERSUS: Readonly<Record<ServerId, string>> = {
  fastify: "Fastify는 가운데 값으로 7초까지 기계어가 앞서다가 8초부터 JIT이 앞질렀어요. 앞지른 때는 잴 때마다 달랐어요.",
  express: "Express는 14초까지 기계어가 앞서다가 15초에 JIT이 막 앞질렀어요.",
  hono: "Hono는 15초 안에는 따라잡히지 않았어요.",
};

/** 도판과 RSS에 늘 적는 잰 조건 */
export const RACE_NOTE = "인텔 맥의 리눅스 컨테이너에서 코어 하나로 잰 값이에요. 서버를 띄운 순간부터 셌어요. 다섯 번 잰 가운데 값이라, 두 줄이 가까울 때는 어느 쪽이 빠르다고 잘라 말하기 어려워요. 15초 뒤는 재지 않았어요.";

export const RACE_COLUMNS = ["서버", "방식", ...RACE_SECONDS.map((second) => `${second}초`)];

export function raceRows(): { key: string; cells: string[] }[] {
  return SERVERS.flatMap(({ id, name, counts }) => MODES.map((mode) => ({ key: `${id}-${mode}`, cells: [name, MODE_NAMES[mode], ...RACE_SECONDS.map((second) => inCount(counts[mode][second - 1]))] })));
}
