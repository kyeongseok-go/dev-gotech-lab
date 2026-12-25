import { BRIEF_COUNTS, MODEL_FORMULA, MODEL_LIMIT, MODEL_NOTICE, split, WORKS } from "@/lib/agent-split";

/** RSS 본문에서 에이전트 수 도판을 대신하는 표. 모형이라는 말을 표보다 먼저 둔다 */
export function FeedAgentSplit() {
  return (
    <>
      <p><strong>{MODEL_NOTICE.strong}</strong> {MODEL_NOTICE.rest} {MODEL_FORMULA}</p>
      <table>
        <thead><tr><th>일의 종류</th>{BRIEF_COUNTS.map((n) => <th key={n}>{n}개</th>)}</tr></thead>
        <tbody>
          {WORKS.map((work) => (
            <tr key={work.name}>
              <th>{work.name}</th>
              {BRIEF_COUNTS.map((n) => { const { minutes, tokenText } = split(work, n); return <td key={n}>{`${minutes}분, 토큰 ${tokenText}`}</td>; })}
            </tr>
          ))}
        </tbody>
      </table>
      <p>{MODEL_LIMIT}</p>
    </>
  );
}
