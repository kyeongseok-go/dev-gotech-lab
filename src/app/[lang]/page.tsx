import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { PostRow } from "@/components/blog/post-row";
import { JsonLd } from "@/components/seo/json-ld";
import { LabHead } from "@/components/section/lab-head";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { formatDateDot, padNumber } from "@/lib/format";
import { DEFAULT_LANG, I18N_PUBLIC, isLocale, languageAlternates, localizePath } from "@/lib/i18n/config";
import { getTranslatedPosts, langsWithPosts, postNumber } from "@/lib/i18n/posts";
import { SITE_TEXT } from "@/lib/i18n/site";
import { UI } from "@/lib/i18n/ui";
import { pageMetadata } from "@/lib/page-metadata";

interface Props {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { homeTitle, description } = SITE_TEXT[lang];
  return {
    ...pageMetadata({ title: `${homeTitle} | ${SITE_NAME}`, description, path: `/${lang}`, lang, languages: languageAlternates("/", langsWithPosts()), noindex: !I18N_PUBLIC }),
    // 레이아웃의 "| GoTechy" 틀이 한 번 더 붙지 않게 못박는다
    title: { absolute: `${homeTitle} | ${SITE_NAME}` },
  };
}

/** 영어·일본어 홈. 번역된 글과 지은이, 한국어로만 있는 곳의 안내만 둔 가벼운 화면이다 */
export default async function LocaleHome({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const text = UI[lang].home;
  const posts = getTranslatedPosts(lang);
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${SITE_URL}/${lang}`,
    description: SITE_TEXT[lang].description,
    inLanguage: lang,
  };

  return (
    <main className="pt-28 md:pt-32 pb-24 px-[var(--gutter)] max-w-[84rem] mx-auto">
      <JsonLd data={website} />

      <section aria-labelledby="hero-title" className="border-t border-on-surface pt-3">
        <p className="section-label">{text.eyebrow}</p>
        {/* 사이트 구호는 어느 언어판에서나 영어 그대로다 */}
        <h1 id="hero-title" lang="en" className="mt-8 md:mt-12 type-display-xl">
          <span className="block">Go Build the</span>
          <span className="block">
            <span className="marker">Technology,</span>
          </span>
          <span className="block text-on-surface-muted">more easy.</span>
        </h1>
        <p className="lead-rule mt-8 max-w-[46rem] type-body text-on-surface-variant">{text.lead}</p>
        <Link href={localizePath("/blog", lang)} className="btn-primary mt-8 inline-flex h-12 px-6 text-[15px]">
          {text.readPosts}
          <ArrowUpRight aria-hidden size={16} className="btn-arrow" />
        </Link>
      </section>

      <section aria-labelledby="posts-title" className="mt-20 md:mt-28">
        <LabHead index="01" id="posts-title" title={text.postsTitle} meta={`N = ${padNumber(posts.length)}`} className="mb-0 md:mb-0" />
        <div className="border-b border-hairline">
          {posts.map((post) => (
            <PostRow
              key={post.slug}
              post={post}
              href={localizePath(`/blog/${post.slug}`, lang)}
              number={postNumber(post.slug)}
              dateLabel={formatDateDot(post.date)}
              readingMinutes={post.readingMinutes}
              headingLevel="h3"
            />
          ))}
        </div>
      </section>

      <div className="mt-20 md:mt-28 grid grid-cols-12 gap-x-6 gap-y-16 lg:gap-x-10">
        <section aria-labelledby="author-title" className="col-span-12 lg:col-span-5">
          <LabHead index="02" id="author-title" title={text.authorTitle} className="mb-6 md:mb-6" />
          <ul className="space-y-2 type-body text-on-surface-variant">
            {text.authorLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="korean-title" className="col-span-12 lg:col-span-7">
          <LabHead index="03" id="korean-title" title={text.koreanTitle} className="mb-6 md:mb-6" />
          <p className="type-body text-on-surface-variant">{text.koreanBody}</p>
          <ul className="mt-6 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
            {text.koreanLinks.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} hrefLang={DEFAULT_LANG} className="group flex h-full items-center justify-between gap-3 bg-page px-4 py-4 transition-colors hover:bg-surface-container-low">
                  <span className="text-on-surface transition-colors group-hover:text-do-primary">{label}</span>
                  <span aria-hidden className="border border-hairline px-1 font-code text-[9px] leading-[1.4] text-on-surface-muted">KO</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
