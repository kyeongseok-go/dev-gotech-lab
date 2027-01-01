import { feedPostLink } from "@/components/i18n/post-link";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { escapeXml, renderFeedBody, toCdata } from "@/lib/feed-xml";
import { LOCALES, isLocale, localizePath } from "@/lib/i18n/config";
import { MDX_COLLECTION, getTranslatedPosts } from "@/lib/i18n/posts";
import { UI } from "@/lib/i18n/ui";
import { rssPath } from "@/lib/page-metadata";

/** 언어별 피드. 번역된 글만 싣는다. 빌드 때 한 번 만들어 정적 자산 캐시에서 내보낸다(런타임 렌더 0) */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) return new Response("Not found", { status: 404 });
  const posts = getTranslatedPosts(lang);
  const translated = new Set(posts.map((post) => post.slug));
  const components = { a: feedPostLink(lang, translated, UI[lang].post.koreanMark) };

  const items = await Promise.all(
    posts.map(async (post) => {
      // 이 피드는 새로 생겨 구독 이력이 없으므로 고유 번호도 지금 주소로 둔다
      const link = `${SITE_URL}${localizePath(`/blog/${post.slug}`, lang)}`;
      const body = await renderFeedBody({ collection: MDX_COLLECTION[lang], slug: post.slug, link, lang, components });
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>${post.description ? `\n      <description>${escapeXml(post.description)}</description>` : ""}${post.category ? `\n      <category>${escapeXml(post.category)}</category>` : ""}
      <content:encoded>${toCdata(body)}</content:encoded>
    </item>`;
    }),
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${SITE_URL}/${lang}</link>
    <description>${escapeXml(UI[lang].rss.description)}</description>
    <language>${lang}</language>
    <atom:link href="${SITE_URL}${rssPath(lang)}" rel="self" type="application/rss+xml"/>
${items.join("\n")}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
