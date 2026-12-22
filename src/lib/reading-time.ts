/** 한국어 기준 1분에 읽는 글자 수(공백 제외하지 않음) */
const CHARS_PER_MINUTE = 500;

/** MDX 원문에서 화면에 읽히는 글자만 세어 분으로 바꾼다. 링크 주소·마크다운 기호·태그 이름은 뺀다 */
export function readingMinutes(raw: string): number {
  const text = raw
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<\/?[A-Za-z][\w.]*/g, "")
    .replace(/[#>*`|{}[\]=]|-{3,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return Math.max(1, Math.round(text.length / CHARS_PER_MINUTE));
}
