/** 투명 PNG 해설 글의 시험 그림. 값은 public 의 PNG 에서 읽은 것이고 e2e/png-hidden.spec.ts 가 파일과 맞춰 본다 */

export const SAMPLE = {
  file: "/images/blog/png-hidden/room-hidden.png",
  name: "room-hidden.png",
  /** 눈에 보이는 그대로 */
  seen: "/images/blog/png-hidden/seen.webp",
  /** 같은 파일에서 알파만 모두 255로 올린 것 */
  bared: "/images/blog/png-hidden/bared.webp",
  width: 600,
  height: 750,
} as const;

export interface Spot {
  id: string;
  name: string;
  x: number;
  y: number;
  /** 파일에 적힌 빨강·초록·파랑. 알파는 셋 다 0이다 */
  rgb: readonly [number, number, number];
}

export const SPOTS: readonly Spot[] = [
  { id: "curtain", name: "커튼", x: 372, y: 160, rgb: [251, 171, 52] },
  { id: "sky", name: "창밖 하늘", x: 540, y: 75, rgb: [167, 139, 182] },
  { id: "blanket", name: "이불", x: 60, y: 470, rgb: [103, 137, 134] },
];

export const MAX_ALPHA = 255;
export const SPOT_COLUMNS = ["짚은 곳", "빨강", "초록", "파랑", "알파"] as const;
export const spotRow = ({ name, rgb }: Spot) => [name, ...rgb.map(String), "0"];
export const SEEN_ALT = "투명한 바탕 위에 고텍이만 서 있는 그림";
export const BARED_ALT = "같은 파일의 알파를 모두 올리자 고텍이 뒤로 달력, 액자, 노란 커튼과 창밖, 이불, 빨래 바구니, 책상이 다시 나타난 그림";
export const SAMPLE_NOTE = "새로 그린 방에 고텍이를 세운 시험 그림이에요. rembg 2.0.98을 파이썬에서 putalpha=True로 불러 배경을 지웠어요. 방은 AI로 그렸고, 실제 집이 아니에요.";

export function explainSpot({ name, rgb: [r, g, b] }: Spot, alpha: number): string {
  const colour = `${name}의 색은 빨강 ${r}, 초록 ${g}, 파랑 ${b}`;
  if (alpha === 0) return `${colour}. 알파가 0이라 안 보일 뿐, 파일에는 이 색이 적혀 있어요.`;
  return `${colour}. 색은 그대로 두고 알파만 0에서 ${alpha}로 올렸어요.`;
}
