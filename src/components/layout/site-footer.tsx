"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { DEFAULT_LANG, langOfPath, localizePath } from "@/lib/i18n/config";
import { NAV_TEXT } from "@/lib/i18n/nav";

const SITE_LINKS = [
  { href: "/blog", label: "Blog" },
  { href: "/projects", label: "Projects" },
  { href: "/showcase", label: "Showcase" },
  { href: "/card-news", label: "Card News" },
  { href: "/graph", label: "지식 그래프" },
  { href: "/ai-map", label: "AI 도구 지도" },
  { href: "/about", label: "About" },
  { href: "/subscribe", label: "Subscribe" },
];

/** 영어·일본어판이 있는 곳. 나머지는 한국어 화면으로 간다 */
const LOCALIZED = new Set(["/blog", "/rss.xml"]);

const CONNECT_LINKS = [
  { href: "https://github.com/kyeongseok-go", label: "GitHub", external: true },
  { href: "mailto:kugll9606@gmail.com", label: "Email", external: false },
  { href: "/rss.xml", label: "RSS", external: false },
];

const COLOPHON = [
  { k: "Type", v: "Pretendard · Geist Mono" },
  { k: "Stack", v: "Next.js 16 · Tailwind v4 · Velite MDX" },
  { k: "Host", v: "Cloudflare Workers" },
];

/** 한국어로만 있는 화면으로 가는 링크에 붙는 작은 표시 */
function KoreanMark({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden className="border border-hairline px-1 font-code text-[9px] leading-[1.4] text-on-surface-muted">KO</span>
      <span className="sr-only"> ({label})</span>
    </>
  );
}

const LINK_CLASS =
  "group inline-flex items-center gap-1 text-[15px] text-on-surface hover:text-do-primary transition-colors";

/**
 * SiteFooter — 노트 뒷표지(콜로폰).
 * 잉크 룰 + 4열 헤어라인 표: 브랜드 · 목차 · 연락 · 콜로폰.
 * 주소로 언어를 정하려고 클라이언트 컴포넌트다. 연도는 서버가 정해 넘긴다(브라우저에서 다시 구하면 해가 바뀔 때 서버 HTML 과 어긋난다).
 */
export function SiteFooter({ year }: { year: number }) {
  const lang = langOfPath(usePathname());
  const isKorean = lang === DEFAULT_LANG;
  const text = NAV_TEXT[lang];
  /** 그 언어판이 있으면 그 주소로, 없으면 한국어 주소 그대로 */
  const hrefOf = (href: string) => (LOCALIZED.has(href) ? localizePath(href, lang) : href);
  const isKoreanOnly = (href: string) => !isKorean && href.startsWith("/") && !LOCALIZED.has(href);
  return (
    <footer lang={isKorean ? undefined : lang} className="mt-24 md:mt-32 px-[var(--gutter)]">
      <div className="mx-auto max-w-[84rem] border-t border-on-surface">
        <div className="grid grid-cols-12 gap-px bg-hairline border-b border-hairline">
          <div className="col-span-12 lg:col-span-5 bg-page py-8 lg:pr-8">
            <Link
              href={localizePath("/", lang)}
              aria-label={text.home}
              className="-ml-2 inline-flex items-center transition-opacity hover:opacity-85"
            >
              <BrandLogo size="md" />
            </Link>
            <p className="mt-4 type-small text-on-surface-variant max-w-sm">
              Go Build the Technology, <span className="text-em">more easy.</span>
              <br />
              {text.tagline}
            </p>
          </div>

          <nav aria-label={text.footerIndex} className="col-span-6 lg:col-span-2 bg-page py-8 lg:pl-6">
            <p className="font-code text-[11px] uppercase tracking-[0.12em] text-on-surface-muted mb-4">Index</p>
            <ul className="space-y-2">
              {SITE_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={hrefOf(href)} hrefLang={isKoreanOnly(href) ? DEFAULT_LANG : undefined} className={LINK_CLASS}>
                    {text.labels[href] ?? label}
                    {isKoreanOnly(href) && <KoreanMark label={text.koreanOnly} />}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="col-span-6 lg:col-span-2 bg-page py-8 pl-6">
            <p className="font-code text-[11px] uppercase tracking-[0.12em] text-on-surface-muted mb-4">Connect</p>
            <ul className="space-y-2">
              {CONNECT_LINKS.map(({ href, label, external }) => (
                <li key={href}>
                  <Link
                    href={hrefOf(href)}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className={LINK_CLASS}
                  >
                    {label}
                    <ArrowUpRight
                      aria-hidden
                      size={13}
                      className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-12 lg:col-span-3 bg-page py-8 lg:pl-6">
            <p className="font-code text-[11px] uppercase tracking-[0.12em] text-on-surface-muted mb-4">Colophon</p>
            <dl className="space-y-2 text-sm">
              {COLOPHON.map(({ k, v }) => (
                <div key={k} className="grid grid-cols-[4rem_1fr] gap-2">
                  <dt className="font-code text-xs text-on-surface-muted pt-0.5">{k}</dt>
                  <dd className="text-on-surface-variant">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 py-6 font-code text-xs text-on-surface-muted">
          <p>
            © {year} GoTechy · Designed &amp; developed by <span className="text-on-surface">{isKorean ? "고경석" : "Gotechy"}</span>
          </p>
          <p className="tabular">EOF — end of notebook</p>
        </div>
      </div>
    </footer>
  );
}
