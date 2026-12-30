import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { PostCoverFigure } from "@/components/blog/post-cover";
import { ReadingProgress } from "@/components/blog/reading-progress";
import { postLink } from "@/components/i18n/post-link";
import { MDXContent } from "@/components/mdx/mdx-content";
import { Toc } from "@/components/mdx/toc";
import { DocHeader } from "@/components/section/doc-header";
import { JsonLd } from "@/components/seo/json-ld";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { extractToc, getPublishedBlogs } from "@/lib/content";
import { formatDateDot, padNumber } from "@/lib/format";
import { DEFAULT_LANG, I18N_PUBLIC, LOCALES, isLocale, languageAlternates, localizePath, type Locale } from "@/lib/i18n/config";
import { MDX_COLLECTION, getTranslatedPost, getTranslatedPosts, langsOfPost, type TranslatedPost } from "@/lib/i18n/posts";
import { AUTHOR_NAME, UI, type UiText } from "@/lib/i18n/ui";
import { pageMetadata } from "@/lib/page-metadata";
import avatar from "../../../../../public/images/avatar.webp";

interface Props {
  params: Promise<{ lang: string; slug: string }>;
}

/** pnpm og 가 언어마다 따로 만든 1200×675 그림. 제목이 그림 안에 들어가 한국어 그림을 같이 쓸 수 없다 */
const ogImageOf = (lang: Locale, slug: string) => ({ url: `/images/og/${lang}/${slug}.jpg`, width: 1200, height: 675 });

/** 빌드 때 만든 번역본만 연다. 번역이 없는 글은 런타임 렌더 없이 404 */
export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => getTranslatedPosts(lang).map((post) => ({ lang, slug: post.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const post = isLocale(lang) ? getTranslatedPost(lang, slug) : undefined;
  if (!post) return {};
  return pageMetadata({
    title: post.title,
    description: post.description ?? post.title,
    path: localizePath(`/blog/${slug}`, post.lang),
    lang: post.lang,
    languages: languageAlternates(`/blog/${slug}`, langsOfPost(slug)),
    noindex: !I18N_PUBLIC,
    image: { ...ogImageOf(post.lang, slug), alt: post.title },
    article: { publishedTime: post.date, modifiedTime: post.translated, authors: [AUTHOR_NAME], tags: post.tags },
  });
}

/** 구조화 데이터. 번역본임을 translationOfWork 로 원문에 잇는다 */
function buildJsonLd(post: TranslatedPost, text: UiText) {
  const url = `${SITE_URL}${localizePath(`/blog/${post.slug}`, post.lang)}`;
  const author = { "@type": "Person", name: AUTHOR_NAME, url: `${SITE_URL}/about` };
  const posting = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    image: `${SITE_URL}${ogImageOf(post.lang, post.slug).url}`,
    datePublished: post.date,
    dateModified: post.translated,
    inLanguage: post.lang,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author,
    publisher: author,
    keywords: post.tags.join(", "),
    translationOfWork: { "@type": "BlogPosting", "@id": `${SITE_URL}/blog/${post.slug}`, inLanguage: "ko-KR" },
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/${post.lang}` },
      { "@type": "ListItem", position: 2, name: text.post.crumb, item: `${SITE_URL}/${post.lang}/blog` },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };
  return [posting, breadcrumb];
}

/** 요약 상자. 3줄 요약이 있으면 그것, 없으면 설명을 그대로 싣는다 */
function Summary({ post, number, text }: { post: TranslatedPost; number: number; text: UiText["post"] }) {
  const tldr = post.tldr && post.tldr.length > 0 ? post.tldr : null;
  if (!tldr && !post.description) return null;
  return (
    <section aria-labelledby="summary-title" className="abstract-box mb-12">
      <h2 id="summary-title" className="flex items-baseline justify-between gap-4 font-code text-xs uppercase tracking-[0.12em] text-on-surface">
        <span>{tldr ? text.summaryLines : text.summary}</span>
        <span className="text-on-surface-muted tabular">No.{padNumber(number)}</span>
      </h2>
      {tldr ? (
        <ol className="mt-4 space-y-2.5">
          {tldr.map((line, i) => (
            <li key={line} className="grid grid-cols-[2rem_1fr] gap-2 text-on-surface-variant">
              <span className="font-code text-xs text-do-primary pt-1.5 tabular">{padNumber(i + 1, 2)}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 type-body text-on-surface-variant">{post.description}</p>
      )}
    </section>
  );
}

/** 원문이 번역 뒤에 바뀌었다는 안내. 원문 날짜와 원문 링크를 함께 준다 */
function StaleNotice({ post, text }: { post: TranslatedPost; text: UiText["post"] }) {
  return (
    <aside data-translation-state={post.state} aria-labelledby="stale-title" className="mb-10 border border-on-surface bg-surface-container-low px-5 py-4">
      <p id="stale-title" className="font-semibold text-on-surface">{text.staleTitle}</p>
      <p className="mt-1 type-small text-on-surface-variant">{text.stale(formatDateDot(post.sourceUpdated))}</p>
      <Link href={`/blog/${post.slug}`} hrefLang={DEFAULT_LANG} className="text-link mt-2 inline-flex items-center gap-1 text-sm">
        {text.original} <ArrowUpRight aria-hidden size={14} />
      </Link>
    </aside>
  );
}

/** 글 끝. 원문으로 가는 길과 지은이 */
function PostFooter({ post, text }: { post: TranslatedPost; text: UiText["post"] }) {
  return (
    <>
      <p className="mt-16 border-t border-hairline pt-4 type-small text-on-surface-muted">
        {text.translated(formatDateDot(post.translated))} ·{" "}
        <Link href={`/blog/${post.slug}`} hrefLang={DEFAULT_LANG} className="text-link">
          {text.original}
        </Link>
      </p>
      <section aria-labelledby="author-title" className="mt-10 grid grid-cols-[auto_1fr] items-center gap-5 border-t border-on-surface pt-6">
        <div className="plate size-20 md:size-24">
          <Image src={avatar} alt="" width={96} height={96} sizes="96px" className="relative z-[1] size-full object-cover" />
        </div>
        <div>
          <p id="author-title" className="font-code text-[11px] uppercase tracking-[0.12em] text-on-surface-muted">{text.authorLabel}</p>
          <p className="mt-1 text-lg font-semibold text-on-surface">{AUTHOR_NAME}</p>
          <p className="type-small text-on-surface-variant">{text.authorRole}</p>
          <Link href="/about" hrefLang={DEFAULT_LANG} className="text-link mt-1 inline-flex items-center gap-1 text-sm">
            {text.about} <span className="text-on-surface-muted">{text.koreanMark}</span> <ArrowUpRight aria-hidden size={14} />
          </Link>
        </div>
      </section>
    </>
  );
}

/** 번역된 글 상세. 한국어 상세의 뼈대(머리·그림·요약·목차·본문·지은이)만 두고 이웃 글·연재·관련 글은 뺐다 */
export default async function LocalePostPage({ params }: Props) {
  const { lang, slug } = await params;
  const post = isLocale(lang) ? getTranslatedPost(lang, slug) : undefined;
  if (!post) notFound();

  const text = UI[post.lang].post;
  // 기록 번호는 한국어 글의 번호를 그대로 쓴다. 언어마다 번호가 다르면 같은 글을 가리키기 어렵다
  const all = getPublishedBlogs();
  const number = all.length - all.findIndex((p) => p.slug === slug);
  const toc = extractToc(post.body, post.lang);
  const translated = new Set(getTranslatedPosts(post.lang).map((p) => p.slug));
  const listHref = localizePath("/blog", post.lang);

  return (
    <main className="pt-28 md:pt-32 pb-24 px-[var(--gutter)] max-w-[84rem] mx-auto">
      <ReadingProgress targetId="article-body" />
      <JsonLd data={buildJsonLd(post, UI[post.lang])} />

      <DocHeader
        homeHref={localizePath("/", post.lang)}
        navLabel={text.navLabel}
        crumbs={[{ href: listHref, label: text.crumb }]}
        stamp={{ k: "Entry", v: `No.${padNumber(number)}` }}
        meta={[
          <time key="d" dateTime={post.date}>{formatDateDot(post.date)}</time>,
          text.minRead(post.readingMinutes),
          ...(toc.length > 0 ? [`§ ${padNumber(toc.filter((t) => t.level === 2).length, 2)}`] : []),
        ]}
        title={post.title}
      >
        {post.tags.length > 0 && (
          <ul className="mt-8 flex flex-wrap gap-1.5" aria-label={text.tags}>
            {post.tags.map((tag) => (
              <li key={tag} className="tag-chip">#{tag}</li>
            ))}
          </ul>
        )}
      </DocHeader>

      <div className="grid grid-cols-12 gap-x-6 lg:gap-x-10">
        <article className="col-span-12 lg:col-span-8 min-w-0">
          {post.state === "stale" && <StaleNotice post={post} text={text} />}
          {post.cover && <PostCoverFigure cover={post.cover} labels={text.cover} />}
          <Summary post={post} number={number} text={text} />
          {toc.length > 0 && (
            <div className="lg:hidden">
              <Toc items={toc} variant="inline" labels={text.toc} />
            </div>
          )}
          <div id="article-body" className="max-w-[44rem]">
            <MDXContent
              collection={MDX_COLLECTION[post.lang]}
              slug={slug}
              lang={post.lang}
              components={{ a: postLink(post.lang, translated, text.koreanMark) }}
            />
          </div>
          <PostFooter post={post} text={text} />
        </article>

        {toc.length > 0 && (
          <aside className="col-span-12 hidden lg:col-span-3 lg:col-start-10 lg:block">
            <div className="post-rail lg:sticky lg:top-28">
              <div className="post-rail-toc flex">
                <Toc items={toc} labels={text.toc} />
              </div>
            </div>
          </aside>
        )}
      </div>

      <p className="mt-20 border-t border-hairline pt-6">
        <Link href={listHref} className="text-link inline-flex items-center gap-1">
          <ArrowLeft aria-hidden size={14} /> {text.backToList}
        </Link>
      </p>
    </main>
  );
}
