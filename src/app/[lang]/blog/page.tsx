import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListRow } from "@/components/blog/list-row";
import { PageHeading } from "@/components/section/page-heading";
import { formatDateDot } from "@/lib/format";
import { DEFAULT_LANG, I18N_PUBLIC, isLocale, languageAlternates, localizePath } from "@/lib/i18n/config";
import { getTranslatedPosts, langsWithPosts, postNumber } from "@/lib/i18n/posts";
import { UI } from "@/lib/i18n/ui";
import { pageMetadata } from "@/lib/page-metadata";

interface Props {
  params: Promise<{ lang: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { title, description } = UI[lang].blog;
  return pageMetadata({ title, description, path: `/${lang}/blog`, lang, languages: languageAlternates("/blog", langsWithPosts()), noindex: !I18N_PUBLIC });
}

/** 번역된 글 목록. 글이 적은 동안은 필터 없이 최신순으로만 보여 준다 */
export default async function LocaleBlogPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const text = UI[lang].blog;
  const posts = getTranslatedPosts(lang);

  return (
    <main className="pt-28 md:pt-32 pb-24 px-[var(--gutter)] max-w-[84rem] mx-auto">
      <PageHeading
        eyebrow={text.eyebrow}
        count={posts.length}
        size="xl"
        title={
          <span lang="en">
            <span className="marker">Writing</span> the craft.
          </span>
        }
        lead={text.lead}
      />
      <div className="border-b border-hairline">
        {posts.map((post) => (
          <ListRow
            key={post.slug}
            post={post}
            href={localizePath(`/blog/${post.slug}`, lang)}
            number={postNumber(post.slug)}
            dateLabel={formatDateDot(post.date)}
            readingMinutes={post.readingMinutes}
          />
        ))}
      </div>
      <p className="mt-4 type-small text-on-surface-muted">{text.coverNote}</p>
      <p className="mt-8">
        <Link href="/blog" hrefLang={DEFAULT_LANG} className="text-link inline-flex items-center gap-2">
          {text.allKorean}
          <span aria-hidden className="border border-hairline px-1 font-code text-[9px] leading-[1.4] text-on-surface-muted">KO</span>
        </Link>
      </p>
    </main>
  );
}
