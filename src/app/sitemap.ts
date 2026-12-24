import type { MetadataRoute } from "next";
import {
  getPublishedBlogs,
  getPublishedProjects,
  getPublishedShowcase,
} from "@/lib/content";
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

  const showcasePages: MetadataRoute.Sitemap = getPublishedShowcase().map((item) => ({
    url: `${SITE_URL}/showcase/${item.slug}`,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // 카드 상세는 noindex 라 싣지 않는다(card-news/[id]/page.tsx). 목록 /card-news 는 색인 대상이다
  return [...staticPages, ...blogPages, ...projectPages, ...showcasePages];
}
