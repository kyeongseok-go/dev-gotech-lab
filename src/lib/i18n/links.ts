import { postSlugFromHref } from "../post-links";
import { localizePath, type Locale } from "./config";

export interface LocalizedHref {
  href: string;
  /** 한국어로만 있는 화면으로 간다. 링크에 hreflang="ko" 와 "(Korean)" 표시를 붙인다 */
  korean: boolean;
}

/** 그 언어판이 있는 화면 (글 상세는 번역본이 있을 때만) */
const LOCALIZED_PAGES = new Set(["/", "/blog"]);

/**
 * 번역본 본문의 링크를 그 언어판 주소로 바꾼다. 번역본에도 원문처럼 /blog/slug 로 적어 두므로,
 * 대상 글이 나중에 번역되면 손대지 않아도 링크가 그 언어판으로 올라간다.
 * @param translated 그 언어로 공개된 글의 slug
 */
export function localizeHref(href: string, lang: Locale, translated: ReadonlySet<string>): LocalizedHref {
  // 바깥 주소, 메일, 같은 글 안의 #위치, 내려받는 파일과 그림은 그대로 둔다
  if (!href.startsWith("/") || href.startsWith("//") || /^\/(?:files|images|static)\//.test(href)) return { href, korean: false };
  const cut = href.search(/[?#]/);
  const [path, rest] = cut < 0 ? [href, ""] : [href.slice(0, cut), href.slice(cut)];
  const slug = postSlugFromHref(path);
  const hasVersion = slug ? translated.has(slug) : LOCALIZED_PAGES.has(path.replace(/(.)\/+$/, "$1"));
  return hasVersion ? { href: `${localizePath(path, lang)}${rest}`, korean: false } : { href, korean: true };
}
