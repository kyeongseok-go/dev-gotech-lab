import type { Lang } from "./i18n/config";

/**
 * 제목 글자 → 그 제목으로 건너가는 주소(#id). 본문(mdx-content)과 목차(extractToc)가 같은 값을 내야 한다.
 * 한국어는 이미 퍼진 #주소 를 지키려고 옛 규칙을 그대로 둔다. 그 규칙은 가나와 한자를 지워 일본어 제목이 빈 값이 되므로,
 * 다른 언어는 모든 글자와 숫자를 남긴다.
 */
export function headingId(text: string, lang: Lang = "ko"): string {
  const dashed = text.toLowerCase().replace(/\s+/g, "-");
  return lang === "ko" ? dashed.replace(/[^\w가-힣-]/g, "") : dashed.replace(/[^\p{L}\p{N}_-]/gu, "");
}
