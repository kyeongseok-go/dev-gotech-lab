import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { MDXContent } from "@/components/mdx/mdx-content";
import { JsonLd } from "@/components/seo/json-ld";
import { DocHeader } from "@/components/section/doc-header";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { getBlogBySlug, getNoteBySlug, getNotes, getProjectBySlug } from "@/lib/content";
import { formatDateDot } from "@/lib/format";
import { KIND_LABEL } from "@/lib/graph/labels";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const note = getNoteBySlug(slug);
  if (!note) return {};
  return {
    title: note.title,
    description: note.summary,
    alternates: { canonical: `/graph/${slug}` },
    openGraph: { type: "article", title: note.title, description: note.summary, modifiedTime: note.updated },
  };
}

/** 빌드 때 만든 노트만 연다. 없는 slug 는 런타임 렌더 없이 404 */
export const dynamicParams = false;

export function generateStaticParams() {
  return getNotes().map(({ slug }) => ({ slug }));
}

/** 그래프 노드 id → 읽을 곳. 없는 id 는 velite.config.ts 가 빌드에서 막는다 */
function resolveRelated(id: string) {
  const [kind, slug] = id.split(":");
  if (kind === "post") return { kind: KIND_LABEL.post, title: getBlogBySlug(slug)?.title, href: `/blog/${slug}` };
  if (kind === "project") return { kind: KIND_LABEL.project, title: getProjectBySlug(slug)?.title, href: `/projects/${slug}` };
  return { kind: KIND_LABEL.note, title: getNoteBySlug(slug)?.title, href: `/graph/${slug}` };
}

export default async function NotePage({ params }: Props) {
  const { slug } = await params;
  const note = getNoteBySlug(slug);
  if (!note) notFound();

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "지식 그래프", item: `${SITE_URL}/graph` },
      { "@type": "ListItem", position: 3, name: note.title, item: `${SITE_URL}/graph/${slug}` },
    ],
  };

  return (
    <main className="pt-28 md:pt-32 pb-24 px-[var(--gutter)] max-w-[84rem] mx-auto">
      <JsonLd data={breadcrumb} />
      <DocHeader
        crumbs={[{ href: "/graph", label: "지식 그래프" }]}
        meta={[KIND_LABEL.note, `${formatDateDot(note.updated)} 확인`]}
        title={note.title}
        lead={note.summary}
      >
        <p className="mt-6">
          <Link href={`/graph?node=note:${slug}`} className="text-link text-sm">그래프에서 보기</Link>
        </p>
      </DocHeader>

      <div className="max-w-[44rem]">
        <MDXContent collection="notes" slug={slug} />

        <section aria-labelledby="note-related" className="mt-16">
          <h2 id="note-related" className="border-t border-on-surface pt-3 type-title text-on-surface">이어서 읽기</h2>
          <ul className="mt-4">
            {note.related.map(resolveRelated).map(({ kind, title, href }) => (
              <li key={href} className="border-t border-hairline">
                <Link href={href} className="group flex items-baseline gap-4 py-3.5 text-on-surface-variant transition-colors hover:text-do-primary">
                  <span className="w-14 shrink-0 font-code text-xs text-on-surface-muted">{kind}</span>
                  <span className="flex-1 leading-snug">{title}</span>
                  <ArrowRight aria-hidden size={15} className="shrink-0 self-center" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
