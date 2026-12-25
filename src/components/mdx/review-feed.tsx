import { CHANGES, GATES_SOURCE } from "@/lib/review-gates";

/** RSS 본문에서 검토 화면 도판을 대신하는 글. 네 가지 변경을 모두 편다 */
export function FeedReviewGates() {
  return (
    <>
      <p><strong>무엇을 바꿨는지에 따라 필요한 사람 수</strong></p>
      <ul>{CHANGES.map(({ pick, summary }) => <li key={pick}><strong>{pick}</strong>: {summary}</li>)}</ul>
      <p>어느 변경이든 자동 테스트, AI 코드 검토, 보안 검토를 거치고 합치기 직전에 검사를 한 번 더 돌려요. {GATES_SOURCE}</p>
    </>
  );
}
