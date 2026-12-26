/** 살펴본 결과를 사람에게 보일 말로 바꾼다. 못 본 것까지 안전하다고 말하지 않는다 */
import type { PngHeader } from "./file";
import { type Findings, verdictOf } from "./hidden";

const count = (value: number) => value.toLocaleString("ko-KR");

export const sizeText = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000)).toLocaleString("ko-KR")}KB` : `${(bytes / 1_000_000).toFixed(1)}MB`);

/** 1%가 안 되는 몫을 0%로 뭉개지 않는다 */
export function shareText(part: number, whole: number): string {
  const percent = (part / whole) * 100;
  if (part > 0 && percent < 0.1) return "0.1% 미만";
  if (part < whole && percent > 99.9) return "99.9% 이상";
  return `${Number(percent.toFixed(1))}%`;
}

const KINDS: Record<PngHeader["colour"], string> = { 0: "회색", 2: "RGB", 3: "팔레트", 4: "회색+알파", 6: "RGBA" };
export const describeHeader = ({ width, height, depth, colour, interlaced }: PngHeader) =>
  `${count(width)}×${count(height)}점, ${KINDS[colour]} ${depth}비트${interlaced ? ", 인터레이스" : ""}`;

export interface Report {
  title: string;
  body: string;
}

/** 거의 안 보이는 점은 배경이 옅게 남은 것일 수 있다. 제목만 읽어도 깨끗하다고 여기지 않게 제목부터 달리한다 */
export function reportOf(found: Findings): Report {
  const hasFaint = found.faint > 0;
  const faint = hasFaint ? ` 거의 안 보이는 점 ${count(found.faint)}개에는 배경이 옅게 남아 있을 수 있어요. 부드러운 가장자리인지 배경인지, 알파를 모두 올린 그림에서 확인하세요.` : "";
  switch (verdictOf(found)) {
    case "opaque":
      return hasFaint
        ? { title: "완전히 투명한 점은 없지만, 거의 안 보이는 점이 있어요", body: faint.trim() }
        : { title: "완전히 투명한 점이 없어요", body: "그러니 투명한 점 뒤에 숨은 색도 없어요." };
    case "clean":
      return {
        title: hasFaint ? "완전히 투명한 점에는 색이 없지만, 거의 안 보이는 점이 있어요" : "투명한 점에 남은 색이 없어요",
        body: `투명한 점 ${count(found.clear)}개의 색이 모두 0이에요.${faint}`,
      };
    case "flat":
      return {
        title: hasFaint ? "투명한 점에는 한 가지 색뿐이지만, 거의 안 보이는 점이 있어요" : "한 가지 색만 남아 있어요",
        body: `투명한 점 ${count(found.clear)}개가 모두 같은 색이라, 거기서 배경 그림을 되살릴 수는 없어요.${faint}`,
      };
    case "left":
      return {
        title: "투명한 점에 색이 남아 있어요",
        body: `투명한 점 ${count(found.clear)}개 가운데 ${count(found.coloured)}개(${shareText(found.coloured, found.clear)})예요. 배경인지, 가장자리에 번진 색인지는 아래 그림에서 직접 보세요.${faint}`,
      };
  }
}

/** 그림 말고 함께 든 자료를 어떻게 다루는지. 지울 것이 없는 파일(canClean 이 거짓)이면 보지 않았다는 말만 한다 */
export function extrasText({ extras, tail }: Findings, canClean: boolean): string {
  const names = extras.length > 0 ? `이 파일에는 그림 말고 ${extras.join(", ")} 묶음도 들어 있어요.` : "";
  const hasPlace = extras.includes("eXIf");
  if (!canClean) return [
    names && `${names} 이 도구는 그 안을 보지 않아요.`,
    hasPlace && "eXIf에는 촬영 위치가 적혀 있을 수 있어요.",
    tail > 0 && `그림이 끝난 뒤에는 ${count(tail)}바이트가 덧붙어 있는데, 무엇인지는 이 도구로 알 수 없어요.`,
  ].filter(Boolean).join(" ");
  return [
    names && `${names} 지운 파일에도 그대로 옮겨요.`,
    hasPlace && "eXIf에는 촬영 위치가 적혀 있을 수 있는데, 이 도구는 그 안을 보지도 지우지도 않아요.",
    tail > 0 && `그림이 끝난 뒤에 덧붙은 ${count(tail)}바이트는 지운 파일에 옮기지 않아요.`,
  ].filter(Boolean).join(" ");
}

/** 지운 뒤에 할 말. 거의 안 보이는 점을 남겼으면 거기서 배경이 보일 수 있다고 밝힌다 */
export const cleanedText = (faintLeft: number) =>
  faintLeft > 0
    ? `완전히 투명한 점의 색을 지웠어요. 거의 안 보이는 점 ${count(faintLeft)}개는 남아 있으니, 지운 뒤 그림에 배경이 보이면 그 점도 지우세요.`
    : "숨은 색을 지웠어요. 지운 파일을 내려받을 수 있어요.";

/** 내려받을 이름. 원본을 덮어쓰지 않게 뒤에 -clean 을 붙인다 */
export const cleanName = (name: string) => `${name.replace(/\.png$/i, "") || "image"}-clean.png`;

export function savedText(before: number, after: number): string {
  const change = Math.round((1 - after / before) * 100);
  const compared = change > 0 ? `원본보다 ${change}% 작아요` : change < 0 ? `원본보다 ${-change}% 커요` : "원본과 크기가 비슷해요";
  return `${sizeText(before)} → ${sizeText(after)}, ${compared}.`;
}
