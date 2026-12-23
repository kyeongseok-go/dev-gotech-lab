/** 마크다운 `](/blog/슬러그)` 와 JSX `href="/blog/슬러그"`. 목록 필터(/blog?tag=)와 바깥 주소는 걸리지 않는다 */
const POST_LINK = /(?:\]\(|href=")\/blog\/([a-z0-9][a-z0-9-]*)/g;

/** MDX 원문에서 본문이 가리키는 다른 글의 slug 를 나온 순서대로 한 번씩. 코드 속 예시는 링크가 아니므로 뺀다 */
export function extractPostLinks(raw: string): string[] {
  const prose = raw.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  return [...new Set([...prose.matchAll(POST_LINK)].map((m) => m[1]))];
}
