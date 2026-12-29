import Link from "next/link";
import { AI_BASICS_GROUPS, HERE_LABEL, type MapRow, mapRows, SOON_LABEL } from "@/lib/ai-basics";
import { getPublishedBlogs } from "@/lib/content";

function Stop({ row: { part, question, state, href } }: { row: MapRow }) {
  const number = <span className="basics-no">{String(part).padStart(2, "0")}</span>;
  return (
    <li data-state={state}>
      {href ? (
        <Link href={href} className="basics-stop">{number}<span>{question}</span></Link>
      ) : (
        <span className="basics-stop" aria-current={state === "here" ? "page" : undefined}>
          {number}<span>{question}</span><span className="basics-tag">{state === "here" ? HERE_LABEL : SOON_LABEL}</span>
        </span>
      )}
    </li>
  );
}

/** 연재 열세 편을 네 구간의 노선처럼 보여 준다. 공개된 편만 잇고 나머지는 준비 중으로 둔다 */
export function AiBasicsMap({ current }: { current: string }) {
  const rows = mapRows(current, getPublishedBlogs().map(({ slug }) => slug));
  return (
    <nav aria-label="AI 알고 쓰기 연재 지도" className="basics-map">
      {AI_BASICS_GROUPS.map(({ name, parts }) => (
        <div key={name} className="basics-leg">
          <p className="basics-leg-name">{name}</p>
          <ol>{rows.filter(({ part }) => parts.includes(part)).map((row) => <Stop key={row.slug} row={row} />)}</ol>
        </div>
      ))}
    </nav>
  );
}
