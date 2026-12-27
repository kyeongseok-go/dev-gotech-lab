/**
 * "AI 알고 쓰기" 첫 편의 도판(NextWordLab) 계산.
 * 예문 나무와 칸 수는 설명하려고 지은 것이다. 실제 모델에서 뽑은 값이 아니다.
 */
export interface WordNode {
  word: string;
  /** 열 칸 가운데 채우는 칸 수. 막대 길이와 주사위의 몫을 정한다 */
  weight: number;
  next?: readonly WordNode[];
}

/** 고른 후보의 번호를 차례로 적은 길 */
export type Path = readonly number[];
export type StepKind = "start" | "pick" | "roll" | "reroll";

export const START = "오늘 아침에 따뜻한";
/** 막대 하나의 전체 칸 수 */
export const SCALE = 10;

export const TREE: readonly WordNode[] = [
  {
    word: "커피를", weight: 5, next: [
      { word: "마셨어요.", weight: 6 },
      { word: "한 잔", weight: 3, next: [{ word: "내렸어요.", weight: 6 }, { word: "샀어요.", weight: 4 }] },
      { word: "쏟았어요.", weight: 1 },
    ],
  },
  { word: "햇살이", weight: 2, next: [{ word: "들어왔어요.", weight: 5 }, { word: "비쳤어요.", weight: 4 }, { word: "반가웠어요.", weight: 1 }] },
  { word: "국을", weight: 2, next: [{ word: "끓였어요.", weight: 6 }, { word: "먹었어요.", weight: 4 }] },
  { word: "이불", weight: 1, next: [{ word: "속에서", weight: 10, next: [{ word: "나오기 싫었어요.", weight: 7 }, { word: "뒹굴었어요.", weight: 3 }] }] },
];

/** 길을 따라가며 지나온 낱말들 */
function nodesAt(path: Path): readonly WordNode[] {
  let options = TREE;
  return path.map((index) => {
    const node = options[index];
    if (!node) throw new Error(`예문 나무에 없는 자리입니다: ${path.join(", ")}`);
    options = node.next ?? [];
    return node;
  });
}

/** 지금 문장 뒤에 올 후보. 문장이 끝났으면 비어 있다 */
export function optionsAt(path: Path): readonly WordNode[] {
  return path.length === 0 ? TREE : nodesAt(path).at(-1)?.next ?? [];
}

export const wordsAt = (path: Path): string[] => nodesAt(path).map(({ word }) => word);
export const sentenceAt = (path: Path): string => [START, ...wordsAt(path)].join(" ");
export const isFinished = (path: Path): boolean => optionsAt(path).length === 0;

/** 0 이상 1 미만의 값 하나로 후보를 고른다. 칸 수가 많을수록 자주 뽑힌다 */
export function rollIndex(options: readonly WordNode[], random: number): number {
  if (options.length === 0) throw new Error("뽑을 후보가 없습니다");
  const total = options.reduce((sum, { weight }) => sum + weight, 0);
  let left = random * total;
  const index = options.findIndex(({ weight }) => (left -= weight) < 0);
  return index < 0 ? options.length - 1 : index;
}

/** 문장이 끝날 때까지 주사위로 이어 붙인 길 */
export function rollToEnd(path: Path, random: () => number): Path {
  const options = optionsAt(path);
  return options.length === 0 ? path : rollToEnd([...path, rollIndex(options, random())], random);
}

/** 마지막 글자에 받침이 있는지. 한글이 아니면 없다고 본다 */
function hasFinalConsonant(word: string): boolean {
  const last = word.replace(/[^가-힣]/g, "").at(-1);
  return last ? (last.charCodeAt(0) - 0xac00) % 28 > 0 : false;
}

export const subjectMark = (word: string): "이" | "가" => (hasFinalConsonant(word) ? "이" : "가");
const objectMark = (word: string): "을" | "를" => (hasFinalConsonant(word) ? "을" : "를");

/** 도판 아래에 적고 화면 낭독기가 읽는 설명 */
export function explainStep(path: Path, kind: StepKind): string {
  const word = wordsAt(path).at(-1);
  if (kind === "start" || !word) return `"${START}" 뒤에 올 낱말을 고르거나 주사위로 뽑아 보세요.`;
  if (kind === "reroll") return `주사위로 끝까지 뽑은 문장이에요. "${sentenceAt(path)}" 한 번 더 눌러 보세요.`;
  const how = kind === "roll" ? `주사위로 "${word}"${subjectMark(word)} 뽑혔어요.` : `"${word}"${objectMark(word)} 골라 붙였어요.`;
  const then = isFinished(path) ? "문장이 끝났어요. \"다시 뽑기\"를 눌러 다른 문장이 나오는지 보세요." : "이어서 다음 낱말을 골라 보세요.";
  return `${how} ${then}`;
}

/** 나무를 들여쓴 글로 편다. 시험에서 개요의 설계와 견준다 */
export function treeLines(options: readonly WordNode[] = TREE, depth = 0): string[] {
  return options.flatMap(({ word, weight, next }) => [`${"  ".repeat(depth)}${word} (${weight})`, ...treeLines(next ?? [], depth + 1)]);
}

function endsFrom(path: Path): Path[] {
  const options = optionsAt(path);
  return options.length === 0 ? [path] : options.flatMap((_, i) => endsFrom([...path, i]));
}

/** 같은 시작에서 나올 수 있는 모든 문장 */
export const ALL_SENTENCES: readonly string[] = endsFrom([]).map(sentenceAt);

/** 도판과 RSS에 늘 적는 말 */
export const LAB_NOTE = "막대 길이는 설명하려고 정한 것이에요. 실제 모델에서 잰 값이 아니에요. 실제 모델은 이보다 훨씬 많은 후보 가운데에서 고르고, 정확히는 낱말보다 작은 토막(토큰)을 골라요.";
