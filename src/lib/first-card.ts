/**
 * 애플 인증서 해설 글의 도판 계산. 원고와 함께 만든 파이썬 모형(first_card.py)과 같은 규칙이다.
 * 실제 인증서, TLS, 에어드롭을 다루지 않는다. "못 읽음"은 번호 하나로만 나타낸다.
 */
export type Mode = "before" | "after";
/** 못 읽는 카드의 번호. null 이면 모두 멀쩡하다 */
export type Broken = number | null;

export const CARDS = [
  { owner: "모르는 사람", kind: "stranger" },
  { owner: "전화 주인", kind: "home" },
  { owner: "발급 기관", kind: "issuer" },
] as const;
export type CardKind = (typeof CARDS)[number]["kind"];

export const MODE_NAMES: Record<Mode, string> = { before: "고치기 전", after: "고친 뒤" };
export const brokenName = (broken: Broken) => (broken === null ? "없음" : `${broken}번`);

export const BROKEN_CHOICES: readonly Broken[] = [null, 0, 1, 2];
export const STATES: readonly { mode: Mode; broken: Broken }[] = BROKEN_CHOICES.flatMap((broken) => [
  { mode: "before" as const, broken },
  { mode: "after" as const, broken },
]);

/** 정리한 목록에 남는 카드의 원래 번호. 연결을 끊으면 null */
export function keptCards(mode: Mode, broken: Broken): number[] | null {
  if (broken !== null && !(broken in CARDS)) throw new Error(`없는 카드 번호입니다: ${broken}`);
  if (mode === "after" && broken === 0) return null;
  return CARDS.map((_, i) => i).filter((i) => i !== broken);
}

/** 열쇠는 도착한 0번에서, 이름은 정리한 목록의 0번에서 읽는다 */
export function connect(mode: Mode, broken: Broken): { key: string; name: string; isMixedUp: boolean } | null {
  const kept = keptCards(mode, broken);
  if (!kept) return null;
  const [key, name] = [CARDS[0].owner, CARDS[kept[0]].owner];
  return { key, name, isMixedUp: key !== name };
}

/** 상태마다 도판 아래에 적는 설명 */
export function explain(mode: Mode, broken: Broken): string {
  if (broken === null) {
    return mode === "before"
      ? "열쇠와 이름이 같은 카드에서 나왔어요. 모르는 사람으로 바르게 알아봐요."
      : "열쇠와 이름이 같은 카드에서 나왔어요. 멀쩡한 목록은 전과 똑같이 다뤄요.";
  }
  if (broken === 0) {
    return mode === "before"
      ? "0번을 버리자 1번이 첫 자리로 왔어요. 열쇠는 모르는 사람 것인데 이름은 전화 주인이에요."
      : "0번을 못 읽어서 연결을 끊었어요. 이름을 잘못 읽을 일이 없어요.";
  }
  return mode === "before"
    ? `${broken}번만 빠졌어요. 0번은 제자리라 열쇠와 이름의 주인이 같아요.`
    : "뒤쪽 카드는 고친 뒤에도 건너뛰어요. 열쇠와 이름의 주인은 같아요.";
}

/** 그림을 볼 수 없는 독자와 RSS 리더를 위한 설명 */
export const FIRST_CARD_ALT =
  "카드 세 장이 한 줄로 도착해요. 0번은 모르는 사람, 1번은 전화 주인, 2번은 발급 기관의 카드예요. 열쇠는 늘 도착한 0번에서 읽어요. 이름은 못 읽는 카드를 정리한 뒤 첫 자리에 있는 카드에서 읽어요. 고치기 전 코드에서 0번을 못 읽으면 1번이 첫 자리로 와서, 열쇠는 모르는 사람, 이름은 전화 주인이 돼요. 고친 코드는 이때 연결을 끊어요.";
