import type { Metadata } from "next";
import Link from "next/link";
import { GraphExplorer } from "@/components/graph/graph-explorer";
import { PageHeading } from "@/components/section/page-heading";
import { neighborsOf } from "@/lib/graph/build-graph";
import { getSiteGraph } from "@/lib/graph/site-graph";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "지식 그래프",
  description: "글, 프로젝트, 짧은 노트, 카드뉴스를 주제로 이어 3차원 그래프로 탐색합니다. 주제별 색인으로도 볼 수 있습니다.",
  path: "/graph",
});

export default function GraphPage() {
  const graph = getSiteGraph();
  const neighbors = neighborsOf(graph);
  // 색인에는 글·프로젝트·노트만 싣는다. 카드는 /card-news 에 목록이 있다
  const index = graph.nodes
    .map((node, i) => ({ node, docs: neighbors[i].map((j) => graph.nodes[j]).filter((n) => n.kind !== "card") }))
    .filter(({ node, docs }) => node.kind === "topic" && docs.length > 0)
    .sort((a, b) => b.docs.length - a.docs.length);

  return (
    <main className="pt-28 md:pt-32 pb-24 px-[var(--gutter)] max-w-[84rem] mx-auto">
      <PageHeading
        eyebrow="Knowledge graph"
        count={graph.nodes.length}
        title={<>기록은 <span className="marker whitespace-nowrap">이어질 때</span> 지식이 된다.</>}
        lead={<>글과 프로젝트, 짧은 노트, 매일 모은 카드뉴스를 같은 주제끼리 이었습니다. 하나를 고르면 이어진 기록이 함께 나옵니다.</>}
      />
      <GraphExplorer graph={graph} />

      <section aria-labelledby="graph-index" className="mt-20 md:mt-28">
        <h2 id="graph-index" className="type-headline text-on-surface">주제별 색인</h2>
        <div className="mt-8 columns-1 gap-10 sm:columns-2 lg:columns-3">
          {index.map(({ node, docs }) => (
            <section key={node.id} className="mb-10 break-inside-avoid border-t border-on-surface pt-3">
              <h3 className="type-title text-on-surface">{node.label}</h3>
              <p className="mt-1.5 type-small text-on-surface-muted">{node.blurb}</p>
              <ul className="mt-3">
                {docs.map((doc) => (
                  <li key={doc.id} className="border-t border-hairline">
                    <Link href={doc.href!} className="block py-2.5 text-[15px] leading-snug text-on-surface-variant transition-colors hover:text-do-primary">
                      {doc.label}
                      {doc.kind === "note" && <span className="ml-2 font-code text-[11px] text-on-surface-muted">노트</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </main>
  );
}
