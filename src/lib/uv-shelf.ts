/**
 * uv 0.14 캐시 해설 글의 첫 도판 계산. 값은 실제로 깔아 잰 것이고 단위는 100만 바이트(MB)다.
 * 짝으로 적은 값은 [0.13.17, 0.14.0] 순서다.
 */
export interface Pack {
  name: string;
  from: string;
  to: string;
  /** 이전 버전만 깐 뒤의 크기 */
  first: readonly [number, number];
  /** 새 버전까지 깐 뒤의 크기 */
  both: readonly [number, number];
  /** 새 버전 때문에 0.14.0에 더해진 양. 반올림하기 전 값으로 뺐다 */
  added: number;
  /** 새 버전의 파일 수 */
  files: number;
  /** 그중 이전 버전과 같은 파일을 쓰는 수 */
  shared: number;
}

export const PACKAGES: readonly Pack[] = [
  { name: "transformers", from: "5.27.0", to: "5.27.1", first: [55.77, 55.77], both: [111.55, 57.03], added: 1.26, files: 2990, shared: 2927 },
  { name: "openai", from: "3.76.0", to: "3.76.1", first: [10.95, 10.94], both: [21.91, 11.98], added: 1.04, files: 2385, shared: 1216 },
  { name: "fastapi", from: "0.168.3", to: "0.168.4", first: [0.96, 0.96], both: [1.91, 1.28], added: 0.33, files: 71, shared: 33 },
  { name: "django", from: "6.0.11", to: "6.1.4", first: [23.61, 23.6], both: [47.46, 32.13], added: 8.52, files: 3697, shared: 2186 },
  { name: "pandas", from: "3.1.1", to: "3.1.2", first: [42.98, 42.98], both: [85.97, 62.7], added: 19.73, files: 1558, shared: 1198 },
  { name: "botocore", from: "1.45.7", to: "1.45.8", first: [22.39, 22.26], both: [44.8, 40.3], added: 18.04, files: 2113, shared: 429 },
  { name: "streamlit", from: "1.68.0", to: "1.69.0", first: [32.69, 32.69], both: [65.91, 59.88], added: 27.2, files: 881, shared: 439 },
  { name: "ruff", from: "0.17.7", to: "0.17.8", first: [24.18, 24.18], both: [48.23, 48.23], added: 24.05, files: 9, shared: 1 },
];

/** 0: 빈 선반, 1: 이전 버전만, 2: 새 버전까지 */
export type ShelfStep = 0 | 1 | 2;

export interface ShelfBox {
  /** 선반 폭에 대한 백분율. 선반의 폭은 0.13.17에 두 버전을 깐 크기다 */
  width: number;
  tags: readonly string[];
  isNew: boolean;
}

export interface Shelf {
  version: string;
  total: number;
  boxes: readonly ShelfBox[];
}

export const inMb = (mb: number) => `${mb.toFixed(2)}MB`;

export function shelves(pack: Pack, step: ShelfStep): readonly Shelf[] {
  const { from, to, first, both, added } = pack;
  const width = (mb: number) => (mb / both[0]) * 100;
  return ["0.13.17", "0.14.0"].map((version, i) => {
    const isShared = i === 1;
    const old: ShelfBox = { width: width(first[i]), tags: isShared && step === 2 ? [from, to] : [from], isNew: false };
    const extra: ShelfBox = { width: width(isShared ? added : both[0] - first[0]), tags: [to], isNew: true };
    return { version, total: [0, first[i], both[i]][step], boxes: [old, extra].slice(0, step) };
  });
}

/** 선반 아래에 적는 설명. 작은 파일은 내용이 같아도 합치지 않으므로 "나머지가 모두 바뀌었다"고 하지 않는다 */
export function explainShelf({ name, from, to, first, both, added, files, shared }: Pack, step: ShelfStep): string {
  if (step === 0) return `두 선반이 비었어요. ${name} ${from}부터 깔아 보세요.`;
  if (step === 1) return `${name} ${from}만 깔았어요. 0.13.17은 ${inMb(first[0])}, 0.14.0은 ${inMb(first[1])}예요. 한 버전만 있으면 거의 같아요.`;
  const growth = both[0] === both[1]
    ? `0.14.0도 ${inMb(added)}를 더해서 두 선반이 ${inMb(both[1])}로 같아요.`
    : `0.13.17은 한 벌을 통째로 더 쌓아 ${inMb(both[0])}, 0.14.0은 ${inMb(added)}를 더해 ${inMb(both[1])}예요.`;
  return `${name} ${to}까지 깔았어요. ${growth} 새 버전의 파일 ${files.toLocaleString("en-US")}개 중 ${shared.toLocaleString("en-US")}개는 이미 있던 파일이에요.`;
}

/** 도판과 RSS에 늘 적는 잰 조건 */
export const SHELF_NOTE = "의존성을 빼고 그 패키지만 깔아 잰 값이에요. 한 버전만 쓰면 두 선반은 거의 같아요. 1,024바이트보다 작은 파일은 내용이 같아도 이미 있던 파일로 세지 않았어요.";

export const SHELF_COLUMNS = ["패키지", "0.13.17, 이전 버전만", "0.14.0, 이전 버전만", "0.13.17, 두 버전", "0.14.0, 두 버전", "0.14.0에 더해진 양", "새 버전의 파일 수", "이미 있던 파일 수"];

export function shelfRow({ name, from, to, first, both, added, files, shared }: Pack): string[] {
  return [`${name} ${from} → ${to}`, ...[...first, ...both, added].map(inMb), ...[files, shared].map((n) => `${n.toLocaleString("en-US")}개`)];
}
