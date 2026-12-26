import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CARD_NEWS_DATA } from "../page";
import { CardBrief, SourceButton, SourceNote } from "@/components/card-news/card-brief";
import { CardSlides } from "@/components/card-news/card-slides";
import { ShareButtons } from "@/components/card-news/share-buttons";
import { TitleText } from "@/components/card-news/title-text";
import { JsonLd } from "@/components/seo/json-ld";
import { DocHeader } from "@/components/section/doc-header";
import {
  CATEGORY_LABEL,
  COVER_KIND_LABEL,
  LOGO_NOTICE,
  OLD_IMAGE_SIZE,
  SHARE_IMAGE_SIZE,
  SOURCE_KIND_LABEL,
  isMeaningfulTag,
  toCardView,
  type CardView,
} from "@/lib/card-news";
import { getPublishedBlogs } from "@/lib/content";
import { formatDateDot } from "@/lib/format";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { pageMetadata } from "@/lib/page-metadata";

interface Props {
  params: Promise<{ id: string }>;
}

/* 빌드 때 만든 카드만 연다 — 없는 번호는 런타임 렌더 없이 404.
   (open-next.config.ts 의 정적 자산 증분 캐시가 미리 만든 HTML 을 런타임에 돌려주므로 이제 켤 수 있다.
    캐시 없이 켜면 이 경로가 전부 404 가 된다.) */
export const dynamicParams = false;

function findCard(id: string) {
  // "0185"·"185.0" 같은 다른 표기는 같은 카드의 중복 주소가 되므로 404
  if (!/^[1-9]\d*$/.test(id)) return null;
  const n = Number(id);
  const index = CARD_NEWS_DATA.findIndex((c) => c.id === n);
  return index >= 0 ? { index, card: toCardView(CARD_NEWS_DATA[index]) } : null;
}

export function generateStaticParams() {
  return CARD_NEWS_DATA.map((c) => ({ id: String(c.id) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const found = findCard(id);
  if (!found) return {};
  const { card } = found;
  // 채팅방 미리보기에는 JPEG 가 따로 있으면 그것을, 없으면 화면과 같은 그림을 쓴다
  const shareImage = card.cover?.share ?? card.image_url;
  const shareSize = card.cover ? SHARE_IMAGE_SIZE : OLD_IMAGE_SIZE;
  const description = card.excerpt || `${card.title} — GoTechy 카드뉴스`;
  return {
    ...pageMetadata({
      title: `${card.title} · 카드뉴스 ${card.serial}`,
      shareTitle: card.title,
      description,
      path: `/card-news/${card.id}`,
      image: shareImage ? { url: shareImage, width: shareSize, height: shareSize, alt: `${card.title} 카드 썸네일` } : undefined,
      // 정사각형 그림이라 작은 카드가 맞다
      card: shareImage ? "summary" : undefined,
      article: { publishedTime: card.created_at },
    }),
    // 외부 글의 짧은 요약이라 검색 결과에는 내지 않는다. 링크는 따라가게 둔다.
    // robots.txt 로 막으면 검색 로봇이 이 표시를 읽지 못하므로 막지 않는다
    robots: { index: false, follow: true },
  };
}

/** 카드 태그와 정확히 같은 태그를 가진 블로그 글 (일반어 태그 제외) */
function relatedPosts(tags: string[]) {
  const set = new Set(tags.filter(isMeaningfulTag).map((t) => t.toLowerCase()));
  if (set.size === 0) return [];
  return getPublishedBlogs()
    .filter((p) => p.tags.some((t) => set.has(t.toLowerCase())))
    .slice(0, 3);
}

function SummarySection({ card }: { card: CardView }) {
  return (
    <section aria-labelledby="excerpt-title" className="col-span-12 lg:col-span-7">
      <div className="lab-head mb-6">
        <span className="lab-index">§A</span>
        <h2 id="excerpt-title" className="type-label text-on-surface">요약</h2>
        <span className="font-code text-xs text-on-surface-muted">원문을 줄이거나 옮긴 문장</span>
      </div>
      {card.excerpt ? (
        <blockquote className="quote-specimen">
          {card.excerpt}
          {card.excerptTruncated && <span className="text-on-surface-muted"> …</span>}
          {card.source && (
            <a href="#fn-1" id="fn-ref-1" className="fn-ref" aria-label="각주 1: 출처">
              1
            </a>
          )}
        </blockquote>
      ) : (
        <p className="type-small text-on-surface-muted">요약이 없는 카드입니다. 자세한 내용은 원문에서 확인해 주세요.</p>
      )}
      <SourceNote card={card} isLinked={!!card.excerpt} />
      {card.cover?.logo && <p className="cn-legal">{LOGO_NOTICE}</p>}
    </section>
  );
}

export default async function CardNewsDetailPage({ params }: Props) {
  const { id } = await params;
  const found = findCard(id);
  if (!found) notFound();
  const { card, index } = found;

  const newer = index > 0 ? toCardView(CARD_NEWS_DATA[index - 1]) : null;
  const older = index < CARD_NEWS_DATA.length - 1 ? toCardView(CARD_NEWS_DATA[index + 1]) : null;
  const posts = relatedPosts(card.tags);
  const hasPoints = card.points.length > 0;
  const shownTags = card.tags.filter(isMeaningfulTag);
  const url = `${SITE_URL}/card-news/${card.id}`;

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "카드뉴스", item: `${SITE_URL}/card-news` },
      { "@type": "ListItem", position: 3, name: card.title, item: url },
    ],
  };

  return (
    <main className="cn-detail pt-24 md:pt-28 pb-24 px-[var(--gutter)] max-w-[84rem] mx-auto">
      <JsonLd data={breadcrumb} />

      <DocHeader
        crumbs={[{ href: "/card-news", label: "Card News" }]}
        stamp={{ k: "Card", v: card.serial }}
        meta={[
          <time key="d" dateTime={card.created_at}>{card.dateDot}</time>,
          CATEGORY_LABEL[card.category] ?? card.category,
          card.source ? card.source.name : "출처 없음",
        ]}
        title={<TitleText>{card.title}</TitleText>}
        titleWidth="24em"
      />

      {hasPoints && <CardBrief card={card} />}
      <CardSlides card={card} action={hasPoints ? undefined : <SourceButton card={card} />} />

      <div className="mt-16 grid grid-cols-12 gap-x-6 lg:gap-x-12 gap-y-12">
        {/* §A 요약 전체 · 각주. 요점이 있는 카드는 맨 위에 요약과 요점이 함께 나온다 */}
        {!hasPoints && <SummarySection card={card} />}

        {/* 기록 카드 — 사양 표 + 공유 */}
        <aside
          aria-labelledby="record-title"
          className={hasPoints ? "col-span-12 grid gap-10 lg:grid-cols-[7fr_5fr] lg:gap-x-12" : "col-span-12 lg:col-span-5 flex flex-col gap-10"}
        >
          <div>
            <h2 id="record-title" className="type-label text-on-surface mb-3">기록 카드</h2>
            <dl className="spec-table">
              <dt>No.</dt>
              <dd className="font-code tabular">{card.serial}</dd>
              <dt>Date</dt>
              <dd className="font-code tabular">{card.dateDot}</dd>
              <dt>분류</dt>
              <dd>{CATEGORY_LABEL[card.category] ?? card.category}</dd>
              {card.source && (
                <>
                  <dt>출처</dt>
                  <dd>
                    {card.source.name}
                    <span className="ml-2 font-code text-xs text-on-surface-muted">{SOURCE_KIND_LABEL[card.source.kind]}</span>
                  </dd>
                </>
              )}
              {card.cover && (
                <>
                  <dt>그림</dt>
                  <dd>
                    {COVER_KIND_LABEL[card.cover.kind]}
                    {card.cover.logo && (
                      <span className="mt-1 block text-xs text-on-surface-muted">
                        {card.cover.logo.name} 로고는 {card.cover.logo.owner}의 상표
                      </span>
                    )}
                    {card.cover.credit && (
                      <span className="mt-1 block text-xs text-on-surface-muted">
                        <a href={card.cover.credit.url} target="_blank" rel="noopener noreferrer" className="text-link font-normal">
                          {card.cover.credit.text}
                        </a>{" "}
                        · {card.cover.credit.license}
                      </span>
                    )}
                  </dd>
                </>
              )}
              {shownTags.length > 0 && (
                <>
                  <dt>Tags</dt>
                  <dd>
                    <ul className="flex flex-wrap gap-1.5">
                      {shownTags.map((tag) => (
                        <li key={tag}>
                          <Link href={`/card-news?tag=${encodeURIComponent(tag)}`} className="tag-chip tag-chip-sm">
                            #{tag}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </>
              )}
            </dl>
          </div>
          <div>
            <h2 className="type-label text-on-surface">공유</h2>
            <div className="mt-4">
              <ShareButtons url={url} title={card.title} />
            </div>
          </div>
        </aside>
      </div>

      {posts.length > 0 && (
        <section aria-labelledby="related-posts-title" className="mt-20">
          <div className="lab-head mb-6">
            <span className="lab-index">§R</span>
            <h2 id="related-posts-title" className="type-label text-on-surface">이 주제로 쓴 글</h2>
            <span className="font-code text-xs text-on-surface-muted">같은 태그</span>
          </div>
          <ul className="grid gap-px bg-hairline border border-hairline md:grid-cols-3">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="group cell-link">
                  <time dateTime={p.date} className="font-code text-xs text-on-surface-muted tabular">{formatDateDot(p.date)}</time>
                  <span className="type-title text-on-surface group-hover:text-do-primary transition-colors">{p.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="이전·다음 카드" className="mt-20 grid gap-px bg-hairline border border-hairline sm:grid-cols-2">
        {older ? (
          <Link href={`/card-news/${older.id}`} className="group cell-link">
            <span className="flex items-center gap-1 font-code text-xs uppercase tracking-[0.08em] text-on-surface-muted">
              <ArrowLeft aria-hidden size={12} /> 이전 카드 <span className="tabular">{older.serial}</span>
            </span>
            <span className="type-title text-on-surface line-clamp-2 group-hover:text-do-primary transition-colors">{older.title}</span>
          </Link>
        ) : (
          <div className="hidden sm:block bg-page" />
        )}
        {newer ? (
          <Link href={`/card-news/${newer.id}`} className="group cell-link items-end text-right">
            <span className="flex items-center justify-end gap-1 font-code text-xs uppercase tracking-[0.08em] text-on-surface-muted">
              다음 카드 <span className="tabular">{newer.serial}</span> <ArrowRight aria-hidden size={12} />
            </span>
            <span className="type-title text-on-surface line-clamp-2 group-hover:text-do-primary transition-colors">{newer.title}</span>
          </Link>
        ) : (
          <div className="hidden sm:block bg-page" />
        )}
      </nav>

      <p className="mt-10">
        <Link href="/card-news" className="text-link inline-flex items-center gap-1 text-sm">
          <ArrowLeft aria-hidden size={14} /> 카드뉴스 전체 보기
        </Link>
      </p>
    </main>
  );
}
