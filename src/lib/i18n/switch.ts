import { LANGS, langOfPath, localizePath, stripLang, type Lang, type Locale } from "./config";

export interface SwitchTarget {
  lang: Lang;
  href: string;
  current: boolean;
}

/** 세 언어 모두 있는 화면 */
const SHARED_PAGES = new Set(["/", "/blog"]);

/**
 * 지금 화면에서 갈 수 있는 언어판.
 *  · 홈과 글 목록: 세 언어 모두
 *  · 글 상세: 번역본이 있는 언어만 (없는 언어는 단추를 내지 않는다)
 *  · 한국어로만 있는 화면: 다른 언어는 그 언어의 홈으로
 * @param translations 언어마다 번역된 글의 slug
 */
export function switchTargets(pathname: string, translations: Record<Locale, readonly string[]>): SwitchTarget[] {
  const current = langOfPath(pathname);
  const base = stripLang(pathname).replace(/(.)\/+$/, "$1");
  const slug = /^\/blog\/([^/]+)$/.exec(base)?.[1];
  const hrefOf = (lang: Lang): string | null => {
    if (lang === "ko") return base;
    if (slug) return translations[lang].includes(decodeURIComponent(slug)) ? localizePath(base, lang) : null;
    return localizePath(SHARED_PAGES.has(base) ? base : "/", lang);
  };
  return LANGS.flatMap((lang) => {
    const href = hrefOf(lang);
    return href ? [{ lang, href, current: lang === current }] : [];
  });
}
