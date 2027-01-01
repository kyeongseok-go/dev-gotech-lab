import { createHash } from "node:crypto";

interface SourceText {
  title: string;
  description?: string;
  tldr?: readonly string[];
  /** MDX 원문 (머리말 제외) */
  body: string;
}

/** 줄 끝 공백과 줄바꿈 표기 차이는 고친 것으로 치지 않는다 */
const tidy = (text: string) => text.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim();

/**
 * 원문의 지문. 번역본이 번역할 때의 값을 source.hash 로 적어 두고, 달라지면 원문이 바뀐 것이다.
 * 번역되는 것(제목, 설명, 요약, 본문)만 넣는다. 날짜나 그림을 바꿔도 번역이 낡지는 않는다.
 */
export function sourceHash({ title, description = "", tldr = [], body }: SourceText): string {
  const parts = [title, description, ...tldr, body].map(tidy);
  return createHash("sha256").update(parts.join("\n\u0000\n")).digest("hex").slice(0, 12);
}
