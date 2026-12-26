import Link from "next/link";
import type { ReactNode } from "react";
import { formatDateDot } from "@/lib/format";
import { FIELDS } from "@/lib/ai-map/fields";
import type { RelatedPost } from "@/lib/ai-map/post-links";
import type { Limit, Tool } from "@/lib/ai-map/types";
import { checkedLabel, fieldHref, LIMIT_NAME, TIER_NAME } from "@/lib/ai-map/view";

const LINK_NAME = { site: "공식 사이트", docs: "문서", repo: "저장소" } as const;

/** 고르기 전에 알아야 할 사용 조건 */
export function LimitBadges({ limits }: { limits: readonly Limit[] }) {
  return limits.map((limit) => <span key={limit} className="aimap-limit">{LIMIT_NAME[limit]}</span>);
}

export function OutLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="text-link break-words">{children}</a>;
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="aimap-fact">
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** 벤치마크 순위표에서 옮긴 기록. 조건이 다르면 나란히 놓을 수 없어 날짜와 원문을 함께 둔다 */
function Snapshot({ date, url, top }: NonNullable<Tool["snapshot"]>) {
  return (
    <Fact name="순위표 기록">
      <ul>
        {top.map(({ name, score, unit }) => <li key={name}>{name}: <span className="tabular">{score}{unit}</span></li>)}
      </ul>
      <p className="mt-1 text-on-surface-muted">{formatDateDot(date)}에 본 값이에요. <OutLink href={url}>순위표 원문</OutLink></p>
    </Fact>
  );
}

/** 도구 하나의 설명 전부. 확인하지 못한 항목은 칸을 만들지 않는다. 분야 페이지와 지도의 설명 칸이 함께 쓴다 */
export function ToolFacts({ tool, posts }: { tool: Tool; posts: readonly RelatedPost[] }) {
  const { price, latest, links } = tool;
  const about = posts.filter((p) => p.tools.includes(tool.id));
  const also = FIELDS.filter((f) => tool.also.includes(f.id));
  const official = (["site", "docs", "repo"] as const).flatMap((key) => (links[key] ? [{ key, url: links[key] }] : []));
  return (
    <>
      <dl className="aimap-facts">
        <Fact name="이럴 때 쓴다">{tool.useWhen}</Fact>
        <Fact name="이럴 때는 안 맞는다">{tool.avoidWhen}</Fact>
        {tool.terms && <Fact name="사용 조건">{tool.terms.note}</Fact>}
        {tool.measures && <Fact name="재는 것">{tool.measures}</Fact>}
        {tool.misses && <Fact name="못 재는 것">{tool.misses}</Fact>}
        {tool.snapshot && <Snapshot {...tool.snapshot} />}
        <Fact name="가격"><b>{TIER_NAME[price.tier]}</b>{price.note !== "확인 못 함" && <>. {price.note}</>}</Fact>
        {latest && <Fact name="최신 변화">{latest.label}{latest.date && <span className="aimap-date"> {formatDateDot(latest.date)}</span>}</Fact>}
        {tool.korea && <Fact name="한국에서 쓰기">{tool.korea}</Fact>}
        {tool.license && <Fact name="라이선스">{tool.license}</Fact>}
        {tool.released && <Fact name="처음 나온 때"><span className="tabular">{formatDateDot(tool.released)}</span></Fact>}
        {tool.claim && <Fact name="만든 쪽 주장">{tool.claim}</Fact>}
        {also.length > 0 && (
          <Fact name="함께 볼 분야">
            {also.map((f) => <Link key={f.id} href={fieldHref(f.id)} prefetch={false} className="text-link mr-3">{f.name}</Link>)}
          </Fact>
        )}
        {about.length > 0 && (
          <Fact name="이 블로그의 글">
            {about.map((p) => <Link key={p.href} href={p.href} prefetch={false} className="text-link block">{p.title}</Link>)}
          </Fact>
        )}
      </dl>
      <div className="aimap-sources">
        {official.length > 0 && <p>{official.map(({ key, url }) => <span key={key} className="mr-4 inline-block"><OutLink href={url}>{LINK_NAME[key]}</OutLink></span>)}</p>}
        <p className="mt-3 text-on-surface-muted">출처 <span className="tabular">({checkedLabel(tool.verifiedAt)})</span></p>
        <ul>
          {tool.sources.map((s) => <li key={s.url}><OutLink href={s.url}>{s.title}</OutLink></li>)}
        </ul>
      </div>
    </>
  );
}
