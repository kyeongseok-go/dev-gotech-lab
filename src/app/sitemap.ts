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
import { lastModified } from "@/lib/post-updates";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/blog`, changeFrequency: "daily", priority: 0.9 },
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
  return [...staticPages, ...aiMapPages, ...blogPages, ...projectPages, ...showcasePages, ...notePages];
}
