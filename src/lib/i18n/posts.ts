import { blogs, blogsEn, blogsJa } from "@/.velite";
import type { Blog, BlogEn } from "@/.velite";
import type { PostCover } from "@/lib/post-cover";
import { DEFAULT_LANG, LOCALES, type Lang, type Locale } from "./config";
import { sourceDay, translationState, type TranslationState } from "./stale";

/** 번역본 컬렉션. 두 언어의 스키마가 같다 (velite.config.ts 의 translatedBlogs) */
const TRANSLATIONS: Record<Locale, readonly BlogEn[]> = { en: blogsEn, ja: blogsJa };

/** 화면이 쓰는 번역 글. 번역본에 없는 날짜·분류·그림 파일·읽는 시간은 원문에서 물려받는다 */
export interface TranslatedPost {
  lang: Locale;
  slug: string;
  title: string;
  description?: string;
  tldr?: string[];
  tags: string[];
  /** 원문 발행일 (ISO) */
  date: string;
  /** 원문에서 마지막으로 내용이 바뀐 날 (ISO) */
  sourceUpdated: string;
  /** 번역한 날 (ISO) */
  translated: string;
  category?: string;
  readingMinutes: number;
  cover?: PostCover;
  state: TranslationState;
  /** 컴파일된 MDX. 목차를 뽑는 데 쓴다 */
  body: string;
}

/** 원문 그림에 번역한 대체 글·덧붙임·출처 표기를 입힌다 */
function translateCover(cover: Blog["cover"], doc: BlogEn): PostCover | undefined {
  if (!cover) return undefined;
  return {
    ...cover,
    alt: doc.coverAlt ?? cover.alt,
    note: doc.coverNote ?? cover.note,
    source: cover.source ? { ...cover.source, ...doc.coverSource } : undefined,
  };
}

function join(lang: Locale, doc: BlogEn, source: Blog): TranslatedPost {
  return {
    lang,
    slug: doc.slug,
    title: doc.title,
    description: doc.description,
    tldr: doc.tldr,
    tags: doc.tags,
    date: source.date,
    sourceUpdated: sourceDay(source),
    translated: doc.translated,
    category: source.category,
    readingMinutes: source.readingMinutes,
    cover: translateCover(source.cover, doc),
    state: translationState(source, doc),
    body: doc.body,
  };
}

/** 그 언어로 공개된 글을 최신순으로. 원문이 공개돼 있어야 한다 */
export function getTranslatedPosts(lang: Locale): TranslatedPost[] {
  return TRANSLATIONS[lang]
    .filter((doc) => !doc.draft)
    .flatMap((doc) => {
      const source = blogs.find((post) => post.slug === doc.slug && !post.draft);
      return source ? [join(lang, doc, source)] : [];
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function getTranslatedPost(lang: Locale, slug: string): TranslatedPost | undefined {
  return getTranslatedPosts(lang).find((post) => post.slug === slug);
}

/** 언어마다 번역된 글의 slug. 머리의 언어 단추와 본문 링크 바꾸기가 쓴다(본문은 싣지 않는다) */
export function translatedSlugs(): Record<Locale, string[]> {
  return { en: getTranslatedPosts("en").map((p) => p.slug), ja: getTranslatedPosts("ja").map((p) => p.slug) };
}

/** 이 글이 있는 언어. 한국어가 항상 먼저 */
export function langsOfPost(slug: string): Lang[] {
  return [DEFAULT_LANG, ...LOCALES.filter((lang) => getTranslatedPosts(lang).some((p) => p.slug === slug))];
}

/** 글이 한 편이라도 있는 언어판 */
export function langsWithPosts(): Lang[] {
  return [DEFAULT_LANG, ...LOCALES.filter((lang) => getTranslatedPosts(lang).length > 0)];
}

/** 컴파일된 MDX 를 찾는 컬렉션 이름 (src/generated/mdx/registry.ts) */
export const MDX_COLLECTION: Record<Locale, string> = { en: "blogsEn", ja: "blogsJa" };

/** 글의 기록 번호. 어느 언어판에서나 한국어 글의 번호를 쓴다(언어마다 다르면 같은 글을 가리키기 어렵다) */
export function postNumber(slug: string): number {
  const all = blogs.filter((post) => !post.draft).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return all.length - all.findIndex((post) => post.slug === slug);
}
