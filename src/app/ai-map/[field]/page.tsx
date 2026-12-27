import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { blogs } from "@/.velite";
import { MapNote } from "@/components/ai-map/map-note";
import { PickList } from "@/components/ai-map/pick-list";
import { LimitBadges, ToolFacts } from "@/components/ai-map/tool-facts";
import { DocHeader } from "@/components/section/doc-header";
import { JsonLd } from "@/components/seo/json-ld";
import { pickViews } from "@/lib/ai-map/explorer";
import { getAiMap } from "@/lib/ai-map/load";
import { relatedPosts, type RelatedPost } from "@/lib/ai-map/post-links";
import type { AiMap, MapField, Tool } from "@/lib/ai-map/types";
import { checkedRange, fieldHref, fieldTitle, KIND_NAME, toolHref } from "@/lib/ai-map/view";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { pageMetadata } from "@/lib/page-metadata";
import { padNumber } from "@/lib/format";

interface Props {
  params: Promise<{ field: string }>;
}

/** 자료가 있는 분야만 빌드 때 만든다. 없는 주소는 런타임 렌더 없이 404 */
export const dynamicParams = false;

export function generateStaticParams() {
  return getAiMap().fields.map(({ id }) => ({ field: id }));
}

const descriptionOf = (field: MapField) =>
  `${field.summary}. 상황 ${field.picks.length}가지에서 먼저 볼 도구와 이유, ${field.tools.length}개 도구의 가격, 최신 변화, 한국 이용 조건을 출처와 함께 정리했습니다.`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { field: id } = await params;
  const field = getAiMap().fields.find((f) => f.id === id);
  if (!field) return {};
  const [title, description] = [fieldTitle(field), descriptionOf(field)];
  return pageMetadata({ title, description, path: fieldHref(id), article: {} });
}

export default async function AiMapFieldPage({ params }: Props) {
  const { field: id } = await params;
  const map = getAiMap();
  const index = map.fields.findIndex((f) => f.id === id);
  if (index < 0) notFound();
  const field = map.fields[index];
  const posts = relatedPosts(id, blogs, map.fields);
  const days = field.tools.map((t) => t.verifiedAt).sort();
  const checked = checkedRange(days[0], days[days.length - 1]);

  return (
    <main className="mx-auto max-w-[84rem] px-[var(--gutter)] pb-24 pt-28 md:pt-32">
      <JsonLd data={jsonLdOf(field)} />
      <DocHeader
        crumbs={[{ href: "/ai-map", label: "AI 도구 지도" }]}
        stamp={{ k: "분야", v: `${padNumber(index + 1, 2)} / ${padNumber(map.fields.length, 2)}` }}
        meta={[`도구 ${field.tools.length}개`, checked]}
        title={fieldTitle(field)}
        lead={<>{field.summary}. 공식 문서와 보도로 확인한 정보이고, 직접 써 보고 쓴 평가는 아니에요.</>}
      >
        <p className="mt-6"><Link href={`/ai-map?field=${id}`} prefetch={false} className="text-link type-small">3D 지도에서 보기</Link></p>
      </DocHeader>

      <section aria-labelledby="picks" className="aimap-wide">
        <h2 id="picks" className="type-headline text-on-surface">이럴 때는 이것부터</h2>
        <PickList picks={pickViews(map, field)} />
      </section>
      {posts.length > 0 && <Posts posts={posts} />}
      <Tools field={field} posts={posts} />
      <OtherFields map={map} current={id} />
      <MapNote checked={checked} />
    </main>
  );
}

function jsonLdOf(field: MapField) {
  const url = SITE_URL + fieldHref(field.id);
  return [
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: fieldTitle(field),
      description: descriptionOf(field),
      url,
      inLanguage: "ko-KR",
      itemListOrder: "https://schema.org/ItemListUnordered",
      numberOfItems: field.tools.length,
      itemListElement: field.tools.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: SITE_URL + toolHref(field.id, t.id) })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "AI 도구 지도", item: `${SITE_URL}/ai-map` },
        { "@type": "ListItem", position: 3, name: field.name, item: url },
      ],
    },
  ];
}

function Posts({ posts }: { posts: readonly RelatedPost[] }) {
  return (
    <section aria-labelledby="posts" className="mt-14">
      <h2 id="posts" className="type-title text-on-surface">이 분야를 다룬 글</h2>
      <ul className="mt-4 border-b border-hairline">
        {posts.map((p) => (
          <li key={p.href} className="relative grid gap-x-8 gap-y-1 border-t border-hairline py-4 md:grid-cols-[5fr_7fr]">
            <Link href={p.href} prefetch={false} className="font-semibold leading-snug text-on-surface transition-colors after:absolute after:inset-0 hover:text-do-primary">{p.title}</Link>
            <p className="type-small text-on-surface-variant">{p.why}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tools({ field, posts }: { field: MapField; posts: readonly RelatedPost[] }) {
  return (
    <section aria-labelledby="tools" className="mt-20 md:mt-28">
      <h2 id="tools" className="type-headline text-on-surface">도구 {field.tools.length}개</h2>
      <p className="mt-3 type-small text-on-surface-variant">최근에 바뀐 순서예요. 순위가 아니에요.</p>
      <div className="aimap-tools">
        <nav aria-label="도구 바로 가기" className="aimap-toc">
          <ul>
            {field.tools.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.name}</a></li>)}
          </ul>
        </nav>
        <div className="min-w-0">
          {field.tools.map((t) => <ToolArticle key={t.id} tool={t} posts={posts} />)}
        </div>
      </div>
    </section>
  );
}

function ToolArticle({ tool, posts }: { tool: Tool; posts: readonly RelatedPost[] }) {
  return (
    <article id={tool.id} aria-labelledby={`${tool.id}-name`} className="aimap-tool">
      <h3 id={`${tool.id}-name`} className="type-headline text-on-surface">{tool.name}</h3>
      <p className="mt-1.5 flex flex-wrap items-center gap-2 font-code text-xs text-on-surface-muted">
        {KIND_NAME[tool.kind]} · {tool.maker}
        <LimitBadges limits={tool.terms?.limits ?? []} />
      </p>
      <p className="mt-4 max-w-2xl type-body text-on-surface">{tool.oneLine}</p>
      <ToolFacts tool={tool} posts={posts} />
    </article>
  );
}

function OtherFields({ map, current }: { map: AiMap; current: string }) {
  return (
    <nav aria-label="다른 분야" className="mt-20 md:mt-28">
      <h2 className="type-headline text-on-surface">다른 일을 하려면</h2>
      <ul className="mt-6 grid grid-cols-2 gap-x-6 md:grid-cols-3 lg:grid-cols-4">
        {map.fields.filter((f) => f.id !== current).map((f) => (
          <li key={f.id} className="border-t border-hairline">
            <Link href={fieldHref(f.id)} prefetch={false} className="block py-3 transition-colors hover:text-do-primary">
              <span className="block font-semibold">{f.intent}</span>
              <span className="type-small text-on-surface-muted">{f.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
