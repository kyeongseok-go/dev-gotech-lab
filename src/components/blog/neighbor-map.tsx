import Link from "next/link";
import { getBacklinks, getBlogBySlug, getBodyLinks, getSeriesForPost } from "@/lib/content";
import { localNeighbors, type LinkDirection } from "@/lib/graph/neighbors";

const MAX_NEIGHBORS = 8;
/** 연재가 아닌 글을 연재 편들 뒤로 보내는 정렬값 */
const NOT_IN_SERIES = 999;
/** 도판 치수(px). blog.css 의 --row, --wire 로 넘겨 선 끝과 글 제목이 어긋나지 않게 한다 */
const ROW = 60;
const WIRE = 44;
const ORIGIN_X = 7;
const NODE_X = WIRE - 6;

const RELATION: Record<LinkDirection, string> = { both: "서로 언급", out: "이 글이 언급", in: "이 글을 언급", none: "연재" };

/**
 * 이웃 글과 관계 이름. 같은 연재면 편 번호를 쓰고 순서대로 맨 앞에 둔다.
 * site-graph.ts 는 카드뉴스 화면까지 끌고 와 글 페이지 JS 가 늘어나므로, 같은 연결을 글 데이터에서 바로 모은다.
 */
function neighborsFor(slug: string) {
  const series = getSeriesForPost(slug)?.posts ?? [];
  const here = series.findIndex((p) => p.slug === slug);
  const beside = series.filter((_, i) => Math.abs(i - here) === 1).map((p) => `post:${p.slug}`);
  const mentions = new Set(getBacklinks(slug).map((p) => p.slug));
  const neighbors = localNeighbors(`post:${slug}`, getBodyLinks(), MAX_NEIGHBORS, beside).flatMap(({ id, direction }) => {
    const post = getBlogBySlug(id.slice("post:".length));
    if (!post || post.draft) return [];
    const part = series.findIndex((p) => p.slug === post.slug) + 1;
    // 좁은 화면에서는 바로 위 연재 목록과 바로 아래 "이 글을 언급한 글"에 같은 링크가 있다
    const repeated = part > 0 || mentions.has(post.slug);
    return [{ post, direction, part, repeated, relation: part > 0 ? `연재 ${part}편` : RELATION[direction] }];
  });
  return neighbors.sort((a, b) => (a.part || NOT_IN_SERIES) - (b.part || NOT_IN_SERIES));
}

/** 지금 글(왼쪽 가운데)에서 i 번째 행의 점까지 가는 곡선 */
function wirePath(i: number, count: number): string {
  const y = ROW / 2;
  const originY = (count * ROW) / 2 - i * ROW;
  const bend = (ORIGIN_X + NODE_X) / 2;
  return `M${ORIGIN_X} ${originY}C${bend} ${originY} ${bend} ${y} ${NODE_X} ${y}`;
}

/**
 * 이웃 글 도판. 데스크톱은 선으로 이은 정적 SVG, 모바일은 다른 목록에 없는 글만 남긴 목록이다.
 * 마크업이 하나라 링크가 두 번 읽히지 않고, 스크립트도 더 싣지 않는다.
 */
export function NeighborMap({ slug }: { slug: string }) {
  const neighbors = neighborsFor(slug);
  if (neighbors.length === 0) return null;
  return (
    <nav aria-labelledby="neighbors-title" className={`neighbor-map mt-16 lg:mt-0 ${neighbors.every((n) => n.repeated) ? "max-lg:hidden" : ""}`}>
      <div className="mb-2 flex items-baseline justify-between border-t border-on-surface pt-3 font-code text-xs tracking-[0.12em]">
        <h2 id="neighbors-title" className="text-on-surface">이웃 글</h2>
        <Link href={`/graph?node=post:${slug}`} className="text-link tracking-normal">그래프에서 보기</Link>
      </div>
      <ul style={{ "--row": `${ROW}px`, "--wire": `${WIRE}px` } as React.CSSProperties}>
        {neighbors.map(({ post, direction, relation, repeated }, i) => (
          <li key={post.slug} className={repeated ? "max-lg:hidden" : undefined}>
            <Link href={`/blog/${post.slug}`} className="neighbor-link">
              <svg aria-hidden width={WIRE} height={ROW} className="neighbor-wire">
                <path d={wirePath(i, neighbors.length)} data-direction={direction} />
                <circle cx={NODE_X} cy={ROW / 2} r={4} />
              </svg>
              <span className="neighbor-relation">{relation}</span>
              <span className="neighbor-title">{post.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
