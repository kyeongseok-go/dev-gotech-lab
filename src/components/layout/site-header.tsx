"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandLogo } from "@/components/brand/brand-logo";
import { LangSwitch } from "@/components/layout/lang-switch";
import { DEFAULT_LANG, I18N_PUBLIC, langOfPath, localizePath, stripLang, type Locale } from "@/lib/i18n/config";
import { NAV_TEXT } from "@/lib/i18n/nav";
import { switchTargets } from "@/lib/i18n/switch";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/blog", label: "Blog" },
  { href: "/card-news", label: "카드뉴스" },
  { href: "/graph", label: "지식 그래프" },
  { href: "/ai-map", label: "AI 도구 지도" },
  { href: "/projects", label: "Projects" },
  { href: "/showcase", label: "Showcase" },
  { href: "/about", label: "About" },
];

/** 영어·일본어판이 있는 메뉴. 나머지는 한국어 화면으로 가고 "KO" 표시가 붙는다 */
const LOCALIZED = new Set(["/", "/blog"]);
const NO_TRANSLATIONS: Record<Locale, string[]> = { en: [], ja: [] };

/** 메뉴를 펼치는 폭. Tailwind 가 읽을 수 있게 클래스를 통째로 적는다 */
const WIDE = {
  lg: { menu: "hidden lg:flex", toggle: "lg:hidden" },
  xl: { menu: "hidden xl:flex", toggle: "xl:hidden" },
} as const;

interface SiteHeaderProps {
  /** 언어마다 번역된 글의 slug. 글 상세에서 갈 수 있는 언어를 고르는 데 쓴다 */
  translations?: Record<Locale, string[]>;
}

/** 한국어로만 있는 화면으로 가는 링크에 붙는 작은 표시 */
function KoreanMark({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden className="ml-1 self-center border border-hairline px-1 font-code text-[9px] leading-[1.4] text-on-surface-muted">KO</span>
      <span className="sr-only"> ({label})</span>
    </>
  );
}

/**
 * SiteHeader — 랩 노트북 헤더.
 * 좌: 로고 / 중: 번호가 붙은 목차형 내비(01 Blog …) / 우: 언어 단추, 테마 토글.
 * 활성 항목은 마커 사각 + 잉크색. 하단은 헤어라인 1px.
 * 주소의 첫 칸(/en, /ja)으로 언어를 정해 메뉴 문구와 갈 곳을 바꾼다.
 */
export function SiteHeader({ translations = NO_TRANSLATIONS }: SiteHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const lang = langOfPath(pathname);
  const isKorean = lang === DEFAULT_LANG;
  const text = NAV_TEXT[lang];
  const basePath = stripLang(pathname);

  // <html lang> 은 루트 레이아웃이 한국어로 고정해 내보낸다. 처음 열 때는 layout.tsx 의 인라인 스크립트가, 화면 안에서 오갈 때는 여기서 맞춘다
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const links = NAV_LINKS.map(({ href, label }) => {
    const localized = isKorean || LOCALIZED.has(href);
    return { key: href, href: localized ? localizePath(href, lang) : href, label: text.labels[href] ?? label, korean: !localized };
  });
  const isActive = (href: string) => (href === "/" ? basePath === "/" : basePath.startsWith(href));
  // 공개 전에는 한국어 화면에 언어 단추를 내지 않는다. 영어·일본어 화면에서는 한국어로 돌아갈 길이 늘 있어야 한다
  const targets = I18N_PUBLIC || !isKorean ? switchTargets(pathname, translations) : [];
  // 영어·일본어 메뉴는 이름이 길고 KO 표시가 붙어, 넓은 화면(xl)부터 펼치고 번호를 뺀다
  const wide = isKorean ? WIDE.lg : WIDE.xl;
  // 한국어 화면에 언어 단추가 들어오면 1024px 에서 메뉴가 넘친다. 단추가 있을 때만 그 폭에서 항목 사이를 좁힌다
  const itemPad = !isKorean ? "px-1.5 2xl:px-2.5" : targets.length > 1 ? "px-1.5 xl:px-2.5" : "px-2.5";

  return (
    <>
      <a
        href="#main"
        lang={isKorean ? undefined : lang}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-on-surface focus:px-4 focus:py-2 focus:text-page"
      >
        {text.skip}
      </a>
      <header lang={isKorean ? undefined : lang} className="glass-nav fixed top-0 z-50 w-full">
        <nav
          aria-label={text.mainNav}
          className="mx-auto flex h-16 md:h-[72px] max-w-[84rem] items-center justify-between gap-6 px-[var(--gutter)]"
        >
          <Link
            href={localizePath("/", lang)}
            aria-label={text.home}
            className="-ml-2 inline-flex shrink-0 items-center transition-opacity hover:opacity-90"
          >
            <BrandLogo size="sm" priority />
          </Link>

          <ul className={`${wide.menu} items-center gap-1 xl:gap-2`}>
            {links.map(({ key, href, label, korean }, i) => {
              const active = isActive(key);
              return (
                <li key={key}>
                  <Link
                    href={href}
                    hrefLang={korean ? DEFAULT_LANG : undefined}
                    aria-current={active ? "page" : undefined}
                    className={`group inline-flex items-baseline gap-1.5 ${itemPad} py-2 text-[15px] font-medium whitespace-nowrap transition-colors ${
                      active ? "text-on-surface" : "text-on-surface-muted hover:text-on-surface"
                    }`}
                  >
                    {isKorean && (
                      <span
                        className={`font-code text-[10px] tabular ${
                          active ? "text-do-primary" : "text-on-surface-faint group-hover:text-on-surface-muted"
                        }`}
                      >
                        {String(i).padStart(2, "0")}
                      </span>
                    )}
                    <span className={active ? "marker" : ""}>{label}</span>
                    {korean && <KoreanMark label={text.koreanOnly} />}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            <LangSwitch targets={targets} label={text.langSwitch} />
            <ThemeToggle labels={text.theme} />
            <button
              type="button"
              className={`inline-flex size-10 items-center justify-center text-on-surface ${wide.toggle}`}
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? text.menuClose : text.menuOpen}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>

        {mobileOpen && (
          <div id="mobile-nav" className={`${wide.toggle} border-t border-hairline bg-page px-[var(--gutter)] pb-6`}>
            <ul>
              {links.map(({ key, href, label, korean }, i) => {
                const active = isActive(key);
                return (
                  <li key={key} className="border-b border-hairline">
                    <Link
                      href={href}
                      hrefLang={korean ? DEFAULT_LANG : undefined}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className="flex items-baseline gap-4 py-4"
                    >
                      <span className={`font-code text-xs tabular ${active ? "text-do-primary" : "text-on-surface-muted"}`}>
                        {String(i).padStart(2, "0")}
                      </span>
                      <span className={`type-title ${active ? "text-on-surface" : "text-on-surface-variant"}`}>{label}</span>
                      {korean && <KoreanMark label={text.koreanOnly} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </header>
    </>
  );
}
