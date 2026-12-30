import type { ComponentPropsWithoutRef } from "react";
import { DEFAULT_LANG, type Locale } from "@/lib/i18n/config";
import { localizeHref } from "@/lib/i18n/links";

/**
 * 번역본 본문의 링크. 그 언어판이 있는 글은 그 언어판으로 보내고,
 * 한국어로만 있는 화면으로 가는 링크에는 hreflang="ko" 와 "(Korean)" 표시를 붙인다.
 * @param translated 그 언어로 공개된 글의 slug
 * @param mark 한국어 화면이라는 표시 글자
 */
export function postLink(lang: Locale, translated: ReadonlySet<string>, mark: string) {
  return function PostLink({ href = "", children, ...props }: ComponentPropsWithoutRef<"a">) {
    const target = localizeHref(href, lang, translated);
    const external = href.startsWith("http");
    return (
      <a
        className="prose-link"
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        download={href.startsWith("/files/") || undefined}
        hrefLang={target.korean ? DEFAULT_LANG : undefined}
        {...props}
        href={target.href}
      >
        {children}
        {target.korean && <span className="text-[0.85em] text-on-surface-muted"> {mark}</span>}
      </a>
    );
  };
}

/** RSS 본문용. 꾸밈 없이 주소와 표시만 바꾼다 */
export function feedPostLink(lang: Locale, translated: ReadonlySet<string>, mark: string) {
  return function FeedPostLink({ href = "", title, children }: ComponentPropsWithoutRef<"a">) {
    const target = localizeHref(href, lang, translated);
    return (
      <a href={target.href} title={title}>
        {children}
        {target.korean && ` ${mark}`}
      </a>
    );
  };
}
