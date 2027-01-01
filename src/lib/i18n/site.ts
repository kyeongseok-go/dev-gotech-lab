import { SITE_NAME } from "../constants";
import type { Locale } from "./config";
import { ja } from "./ja/site";

/** 영어·일본어판의 사이트 소개. 검색 결과와 공유 카드, RSS 소개에 쓴다 */
export interface SiteText {
  /** 홈의 검색 제목 (사이트 이름은 따로 붙는다) */
  homeTitle: string;
  description: string;
  /** 사이트 공용 공유 그림의 대체 글 */
  imageAlt: string;
}

export const SITE_TEXT: Record<Locale, SiteText> = {
  en: {
    homeTitle: "A blog that explains new tech in plain words and lets you try it",
    description: "A tech blog from Korea that explains new AI and developer tools in plain words and keeps a record of what broke along the way. Only translated posts are in English. The rest of the site is in Korean.",
    imageAlt: `${SITE_NAME}, a blog that explains new tech in plain words and lets you try it`,
  },
  ja,
};
