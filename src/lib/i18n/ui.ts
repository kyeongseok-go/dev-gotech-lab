import type { Locale } from "./config";
import { ja } from "./ja/ui";

/**
 * 영어·일본어 화면(src/app/[lang])의 문구. 한국어 화면은 문구를 각 페이지에 그대로 둔다.
 * 일본어는 ja/ui.ts 에 있고 `typeof en` 으로 맞춰 빠진 항목을 타입 오류로 잡는다.
 */
export const en = {
  home: {
    eyebrow: "GoTechy · English",
    lead: "GoTechy is a tech blog from Korea. It explains new AI and developer tools in plain words and keeps a record of what broke along the way.",
    readPosts: "Read the posts",
    postsTitle: "Posts in English",
    authorTitle: "Who writes this",
    authorLines: [
      "Gotechy, a full-stack engineer in Seoul.",
      "5 years and 5 months of work on an office software engine.",
      "Now builds with AI as a pair partner and keeps a daily record of what got built and what went wrong.",
    ],
    koreanTitle: "The rest is in Korean",
    koreanBody: "Only the posts above are translated so far. The pages below open in Korean.",
    koreanLinks: [
      { href: "/blog", label: "All posts" },
      { href: "/card-news", label: "Card news" },
      { href: "/ai-map", label: "AI tool map" },
      { href: "/graph", label: "Knowledge graph" },
      { href: "/projects", label: "Projects" },
      { href: "/about", label: "About" },
    ],
  },
  blog: {
    title: "Blog",
    description: "Posts from GoTechy translated into English. Each one keeps the facts, numbers, and links of the Korean original.",
    eyebrow: "Blog · English",
    lead: "Posts translated from the Korean originals. The facts, numbers, and links are the same as in the original.",
    coverNote: "Pictures are either newly drawn with AI or published by the maker. The source is written under the picture in each post.",
    allKorean: "See every post in Korean",
  },
  post: {
    crumb: "Blog",
    navLabel: "Location",
    minRead: (minutes: number) => `${minutes} min read`,
    translated: (date: string) => `Translated ${date}`,
    tags: "Tags",
    summary: "Abstract · Summary",
    summaryLines: "Abstract · 3-line summary",
    toc: { title: "Contents", nav: "Table of contents" },
    cover: { generated: "AI-generated illustration", source: "Source:" },
    koreanMark: "(Korean)",
    original: "Read the Korean original",
    staleTitle: "The original was updated after this translation",
    stale: (date: string) => `The Korean original was last updated on ${date}. This translation was made before that, so some parts may differ.`,
    authorLabel: "Written by",
    authorRole: "Full-stack engineer · 5 years 5 months on an office software engine · builds with AI as a pair",
    about: "About the author",
    backToList: "All posts in English",
  },
  rss: { description: "Posts from GoTechy translated into English." },
};

export type UiText = typeof en;

export const UI: Record<Locale, UiText> = { en, ja };

/** 지은이 이름. 영어·일본어 화면 모두 블로그 이름으로 적는다 */
export const AUTHOR_NAME = "Gotechy";
