import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { DEFAULT_LANG, LANGS, OG_LOCALE, localizePath, type Lang } from "@/lib/i18n/config";
import { SITE_TEXT } from "@/lib/i18n/site";

interface ShareImage {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

interface PageMetadataInput {
  title: string;
  description: string;
  /** "/blog" 처럼 사이트 안의 경로. canonical 과 공유 주소가 된다 */
  path: string;
  /** 공유 카드에는 다른 제목을 쓸 때만 */
  shareTitle?: string;
  /** 자기 그림이 없으면 사이트 공용 그림을 쓴다 */
  image?: ShareImage;
  card?: "summary" | "summary_large_image";
  /** 글처럼 날짜나 글쓴이가 있는 페이지. 있으면 og:type 이 article 이 된다 */
  article?: { publishedTime?: string; modifiedTime?: string; authors?: string[]; tags?: string[] };
  /** 이 페이지의 언어. 적지 않으면 한국어 */
  lang?: Lang;
  /** 같은 내용의 다른 언어판 주소(hreflang). languageAlternates() 가 만든 값을 넘긴다 */
  languages?: Record<string, string>;
  /** 검색에서 뺄 페이지 */
  noindex?: boolean;
}

/** pnpm og 가 만드는 공용 그림. 그림 속 글과 재료는 scripts/og-images.mjs 의 SITE_CARD 에 있다. 그림에 글자가 들어가 언어마다 한 장씩이다 */
const SITE_IMAGES: Record<Lang, ShareImage> = {
  ko: { url: "/images/og/gotechy.jpg", width: 1200, height: 675, alt: `${SITE_NAME}, 새 기술을 쉽게 풀고 직접 만져 보는 블로그` },
  en: { url: "/images/og/en/gotechy.jpg", width: 1200, height: 675, alt: SITE_TEXT.en.imageAlt },
  ja: { url: "/images/og/ja/gotechy.jpg", width: 1200, height: 675, alt: SITE_TEXT.ja.imageAlt },
};

/** 언어판마다 따로 있는 RSS 주소 */
export const rssPath = (lang: Lang): string => localizePath("/rss.xml", lang);
const rssTitle = (lang: Lang): string => (lang === DEFAULT_LANG ? `${SITE_NAME} RSS` : `${SITE_NAME} RSS (${lang.toUpperCase()})`);

/**
 * 페이지 메타데이터. 모든 페이지가 이 함수를 쓴다.
 * Next.js 는 레이아웃과 페이지의 값을 얕게 합쳐서, 페이지가 openGraph 나 alternates 를 정하면
 * 레이아웃의 사이트 이름, 언어, 그림, RSS 태그가 함께 사라진다. 그래서 매번 전부 채워 돌려준다.
 * twitter 의 제목, 설명, 그림은 Next.js 가 openGraph 값으로 채운다.
 */
export function pageMetadata({ title, description, path, shareTitle = title, image, card = "summary_large_image", article, lang = DEFAULT_LANG, languages, noindex = false }: PageMetadataInput): Metadata {
  /** hreflang 으로 이어진 다른 언어판. og:locale:alternate 로도 알린다 */
  const others = LANGS.filter((other) => other !== lang && languages?.[other]).map((other) => OG_LOCALE[other]);
  const shared = {
    locale: OG_LOCALE[lang],
    ...(others.length > 0 ? { alternateLocale: others } : {}),
    siteName: SITE_NAME,
    url: path,
    title: shareTitle,
    description,
    images: [image ?? SITE_IMAGES[lang]],
  };
  return {
    title,
    description,
    alternates: {
      canonical: path,
      ...(languages ? { languages } : {}),
      types: { "application/rss+xml": [{ url: `${SITE_URL}${rssPath(lang)}`, title: rssTitle(lang) }] },
    },
    openGraph: article ? { ...shared, ...article, type: "article" } : { ...shared, type: "website" },
    twitter: { card },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
