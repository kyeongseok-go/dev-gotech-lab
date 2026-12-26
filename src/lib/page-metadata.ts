import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "@/lib/constants";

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
}

/** pnpm og 가 만드는 공용 그림. 그림 속 글과 재료는 scripts/og-images.mjs 의 SITE_CARD 에 있다 */
const SITE_IMAGE: ShareImage = {
  url: "/images/og/gotechy.jpg",
  width: 1200,
  height: 675,
  alt: `${SITE_NAME}, 새 기술을 쉽게 풀고 직접 만져 보는 블로그`,
};

/**
 * 페이지 메타데이터. 모든 페이지가 이 함수를 쓴다.
 * Next.js 는 레이아웃과 페이지의 값을 얕게 합쳐서, 페이지가 openGraph 나 alternates 를 정하면
 * 레이아웃의 사이트 이름, 언어, 그림, RSS 태그가 함께 사라진다. 그래서 매번 전부 채워 돌려준다.
 * twitter 의 제목, 설명, 그림은 Next.js 가 openGraph 값으로 채운다.
 */
export function pageMetadata({ title, description, path, shareTitle = title, image = SITE_IMAGE, card = "summary_large_image", article }: PageMetadataInput): Metadata {
  const shared = { locale: "ko_KR", siteName: SITE_NAME, url: path, title: shareTitle, description, images: [image] };
  return {
    title,
    description,
    alternates: {
      canonical: path,
      types: { "application/rss+xml": [{ url: `${SITE_URL}/rss.xml`, title: `${SITE_NAME} RSS` }] },
    },
    openGraph: article ? { ...shared, ...article, type: "article" } : { ...shared, type: "website" },
    twitter: { card },
  };
}
