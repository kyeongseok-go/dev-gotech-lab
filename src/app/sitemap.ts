import type { MetadataRoute } from "next";
import {
  getNotes,
  getPublishedBlogs,
  getPublishedProjects,
  getPublishedShowcase,
} from "@/lib/content";
import { getAiMap } from "@/lib/ai-map/load";
import { fieldHref } from "@/lib/ai-map/view";
import { hasShowcaseDetail } from "@/lib/case-studies";
import { SITE_URL } from "@/lib/constants";
import { I18N_PUBLIC, LOCALES, languageAlternates, localizePath, type Lang } from "@/lib/i18n/config";
import { getTranslatedPosts, langsOfPost, langsWithPosts } from "@/lib/i18n/posts";
import { lastModified } from "@/lib/post-updates";

/** hreflang 묶음을 사이트맵 형식(절대 주소)으로. 판이 하나뿐이거나 공개 전이면 아무것도 붙이지 않는다 */
function alternatesOf(path: string, langs: readonly Lang[]): Pick<MetadataRoute.Sitemap[number], "alternates"> {
  const languages = languageAlternates(path, langs);
  if (!languages) return {};
  return { alternates: { languages: Object.fromEntries(Object.entries(languages).map(([lang, href]) => [lang, `${SITE_URL}${href === "/" ? "" : href}`])) } };
}

/** 영어·일본어판 주소. 공개 스위치(I18N_PUBLIC)가 꺼져 있으면 싣지 않는다 */
function localePages(): MetadataRoute.Sitemap {
  if (!I18N_PUBLIC) return [];
  const sites = langsWithPosts();
  return LOCALES.filter((lang) => sites.includes(lang)).flatMap((lang) => [
    { url: `${SITE_URL}/${lang}`, changeFrequency: "weekly" as const, priority: 0.8, ...alternatesOf("/", sites) },
    { url: `${SITE_URL}/${lang}/blog`, changeFrequency: "weekly" as const, priority: 0.7, ...alternatesOf("/blog", sites) },
    ...getTranslatedPosts(lang).map((post) => ({
      url: `${SITE_URL}${localizePath(`/blog/${post.slug}`, lang)}`,
      lastModified: post.translated,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      ...alternatesOf(`/blog/${post.slug}`, langsOfPost(post.slug)),
    })),
  ]);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const sites = langsWithPosts();
  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1.0, ...alternatesOf("/", sites) },
    { url: `${SITE_URL}/blog`, changeFrequency: "daily", priority: 0.9, ...alternatesOf("/blog", sites) },
    { url: `${SITE_URL}/projects`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/showcase`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/card-news`, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/graph`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/services`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
  ];

  const blogPages: MetadataRoute.Sitemap = getPublishedBlogs().map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: lastModified(post),
    changeFrequency: "weekly",
    priority: 0.8,
    ...alternatesOf(`/blog/${post.slug}`, langsOfPost(post.slug)),
  }));

  const projectPages: MetadataRoute.Sitemap = getPublishedProjects().map((p) => ({
    url: `${SITE_URL}/projects/${p.slug}`,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const showcasePages: MetadataRoute.Sitemap = getPublishedShowcase().filter((item) => hasShowcaseDetail(item.slug)).map((item) => ({
    url: `${SITE_URL}/showcase/${item.slug}`,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const notePages: MetadataRoute.Sitemap = getNotes().map((n) => ({
    url: `${SITE_URL}/graph/${n.slug}`,
    lastModified: n.updated,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const aiMap = getAiMap();
  const aiMapPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/ai-map`, lastModified: aiMap.checkedOn, changeFrequency: "daily", priority: 0.9 },
    ...aiMap.fields.map(({ id, tools }) => ({
      url: SITE_URL + fieldHref(id),
      lastModified: tools.map((t) => t.verifiedAt).sort().at(-1),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];

  // 카드 상세는 noindex 라 싣지 않는다(card-news/[id]/page.tsx). 목록 /card-news 는 색인 대상이다
  return [...staticPages, ...aiMapPages, ...blogPages, ...projectPages, ...showcasePages, ...notePages, ...localePages()];
}
