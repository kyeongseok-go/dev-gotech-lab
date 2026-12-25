/**
 * uv 0.14 캐시 해설 글의 둘째 도판 계산. 내용이 같은 파일을 가진 시험용 패키지 alpha, beta를 깔고
 * alpha의 파일만 고친 실험과 같은 규칙이다. e2e/uv-cache.spec.ts 가 실험 출력과 견준다.
 */
export type UvVersion = "0.13.17" | "0.14.0";
export type LinkMethod = "clone" | "hardlink" | "copy";
export type EditWay = "in-place" | "swap";
export type Recovery = "reinstall" | "clean-alpha" | "clean-both" | "clean-all";
export type Pkg = "alpha" | "beta";
export type BoxId = Pkg | "shared";

export interface RippleState {
  version: UvVersion;
  method: LinkMethod;
  way: EditWay;
  isEdited: boolean;
  recovery: Recovery | null;
}

/** 지금 환경의 두 자리와, 고친 뒤에 새로 깐 환경의 두 자리 */
export interface Place {
  id: `${"now" | "new"}-${Pkg}`;
  pkg: Pkg;
  /** 창고의 상자, 따로 가진 상자(own), 창고에서 치워진 예전 상자(leftover) */
  holds: BoxId | "own" | "leftover";
  isChanged: boolean;
}

export interface RippleScene {
  boxes: readonly { id: BoxId; isChanged: boolean }[];
  places: readonly Place[];
}

export const UV_VERSIONS: readonly UvVersion[] = ["0.13.17", "0.14.0"];
export const METHODS: readonly { value: LinkMethod; name: string }[] = [{ value: "clone", name: "clone" }, { value: "hardlink", name: "hardlink" }, { value: "copy", name: "copy" }];
export const WAYS: readonly { value: EditWay; name: string }[] = [{ value: "in-place", name: "제자리에서" }, { value: "swap", name: "새 파일로 바꿔치기" }];
export const RECOVERIES: readonly { value: Recovery; name: string }[] = [
  { value: "reinstall", name: "--reinstall" },
  { value: "clean-alpha", name: "uv cache clean alpha" },
  { value: "clean-both", name: "uv cache clean alpha beta" },
  { value: "clean-all", name: "uv cache clean" },
];
export const PLACE_WORDS = { changed: "바뀜", kept: "그대로", stillChanged: "바뀐 채", restored: "원래대로" };

/** 되돌리기는 하드링크로 깔고 제자리에서 고친 경우만 쟀다 */
export const canRecover = ({ method, way, isEdited }: RippleState) => isEdited && method === "hardlink" && way === "in-place";

const boxOf = (version: UvVersion, pkg: Pkg): BoxId => (version === "0.14.0" ? "shared" : pkg);

/** 되돌리는 명령이 창고에서 실제로 치우는 상자. 0.14.0은 다른 이름표가 남은 상자를 치우지 않는다 */
function emptiedBoxes(version: UvVersion, recovery: Recovery | null): readonly BoxId[] {
  if (recovery === null || recovery === "reinstall") return [];
  if (version === "0.14.0") return recovery === "clean-all" ? ["shared"] : [];
  return recovery === "clean-alpha" ? ["alpha"] : ["alpha", "beta"];
}

export function rippleScene(state: RippleState): RippleScene {
  const { version, method, way, isEdited, recovery } = state;
  if (recovery !== null && !canRecover(state)) throw new Error("재지 않은 되돌리기입니다: 하드링크로 깔고 제자리에서 고친 경우만 쟀습니다");
  const isLinked = method === "hardlink";
  const dirty = isLinked && isEdited && way === "in-place" ? boxOf(version, "alpha") : null;
  const emptied = emptiedBoxes(version, recovery);

  const now = (pkg: Pkg): Place => {
    const isEditedHere = isEdited && pkg === "alpha";
    const box = boxOf(version, pkg);
    const isAlone = !isLinked || (isEditedHere && way === "swap");
    return { id: `now-${pkg}`, pkg, holds: isAlone ? "own" : emptied.includes(box) ? "leftover" : box, isChanged: isEditedHere || (isLinked && box === dirty) };
  };
  const later = (pkg: Pkg): Place => {
    const box = boxOf(version, pkg);
    return { id: `new-${pkg}`, pkg, holds: isLinked ? box : "own", isChanged: isLinked && box === dirty && !emptied.includes(box) };
  };
  return {
    boxes: [...new Set([boxOf(version, "alpha"), boxOf(version, "beta")])].map((id) => ({ id, isChanged: id === dirty && !emptied.includes(id) })),
    places: [now("alpha"), now("beta"), later("alpha"), later("beta")],
  };
}

function explainRecovery(version: UvVersion, recovery: Recovery): string {
  if (recovery === "reinstall") {
    return version === "0.14.0"
      ? "다시 깐 alpha와 beta가 모두 바뀐 채예요. 창고의 바뀐 상자를 또 이어 붙였어요."
      : "다시 깐 alpha는 바뀐 채예요. 창고의 alpha 상자가 이미 바뀌어 있거든요. beta는 원래대로예요.";
  }
  if (version === "0.14.0" && recovery !== "clean-all") {
    const cleaned = recovery === "clean-alpha" ? "alpha만" : "alpha와 beta를 함께";
    return `${cleaned} 지워도 다시 깐 alpha와 beta가 모두 바뀐 채예요. 고친 환경이 아직 쥐고 있는 상자는 창고에서 치우지 않아요.`;
  }
  return recovery === "clean-all"
    ? "다시 깐 alpha와 beta가 모두 원래대로예요. 창고를 전부 비우고 새 상자로 채웠어요."
    : "다시 깐 alpha와 beta가 모두 원래대로예요. 바뀐 상자를 치우고 새 상자로 채웠어요.";
}

/** 상태마다 그림 아래에 적는 설명 */
export function explainRipple(state: RippleState): string {
  const { version, method, way, isEdited, recovery } = state;
  if (recovery !== null) return explainRecovery(version, recovery);
  if (!isEdited) {
    if (method === "clone") return "자리마다 상자가 따로 있어요. 평소에는 디스크를 함께 쓰다가 고친 쪽만 갈라져요.";
    if (method === "copy") return "처음부터 복사해서 자리마다 상자가 따로 있어요.";
    return version === "0.14.0" ? "창고의 상자 하나에 alpha와 beta의 이름표가 함께 달려 있어요." : "창고에 alpha의 상자와 beta의 상자가 따로 있어요.";
  }
  if (method !== "hardlink") return "고친 alpha만 바뀌었어요. 자기 상자를 고친 것이라 나머지 세 자리는 그대로예요.";
  if (way === "swap") return "alpha의 이름표가 새 파일로 옮겨 갔어요. 나머지는 예전 파일을 그대로 써요.";
  return version === "0.14.0"
    ? "alpha만 고쳤는데 네 자리가 모두 바뀌었어요. 네 이름표가 같은 파일을 가리키거든요."
    : "지금 환경과 새 환경의 alpha가 바뀌었어요. beta는 창고에 상자가 따로 있어서 그대로예요.";
}

/** 도판과 RSS에 늘 적는 잰 조건 */
export const RIPPLE_NOTE = "내용이 같은 5MB 파일을 가진 시험용 패키지 둘로 직접 돌린 결과예요. 1,024바이트보다 작은 파일은 0.14에서도 패키지끼리 함께 쓰지 않아요. 하드링크라면 캐시와는 함께 써요.";
export const RECOVERY_NOTE = "고친 환경을 남겨 둔 채 새 폴더에 다시 깔아 봤어요. 고친 환경은 거기서도 다시 깔기 전까지 바뀐 채예요.";
