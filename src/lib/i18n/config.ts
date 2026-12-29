/**
 * 언어 설정. 한국어가 원문이고 주소에 언어 표시가 없다(/blog/…). 영어와 일본어는 /en/…, /ja/… 아래에 둔다.
 * 이 파일은 브라우저로도 가므로 글 자료(.velite)를 가져오지 않는다.
 */
export const DEFAULT_LANG = "ko";
export const LOCALES = ["en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];
export type Lang = typeof DEFAULT_LANG | Locale;
export const LANGS: readonly Lang[] = [DEFAULT_LANG, ...LOCALES];

/**
 * 공개 스위치의 기본값. false 면 영어·일본어 주소는 열리지만 검색에서 빠지고(noindex),
 * 사이트맵·hreflang·한국어 화면의 언어 단추에 나오지 않는다. 실제 기기에서 확인한 뒤 true 로 바꾼다.
 */
const I18N_PUBLIC_DEFAULT = false;
/** 빌드할 때 NEXT_PUBLIC_I18N_PUBLIC=true|false 를 주면 기본값보다 먼저 쓴다(미리보기와 시험용) */
const override = process.env.NEXT_PUBLIC_I18N_PUBLIC;
export const I18N_PUBLIC = override === "true" || override === "false" ? override === "true" : I18N_PUBLIC_DEFAULT;

/** og:locale 값 */
export const OG_LOCALE: Record<Lang, string> = { ko: "ko_KR", en: "en_US", ja: "ja_JP" };

export const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

/** 주소가 어느 언어판인지. "/en", "/en/blog/x" 는 en, "/english" 는 ko */
export function langOfPath(pathname: string): Lang {
  const first = pathname.split("/")[1] ?? "";
  return isLocale(first) ? first : DEFAULT_LANG;
}

/** 언어 표시를 뗀 주소. "/en/blog/x" → "/blog/x", "/ja" → "/" */
export function stripLang(pathname: string): string {
  const lang = langOfPath(pathname);
  if (lang === DEFAULT_LANG) return pathname || "/";
  return pathname.slice(lang.length + 1) || "/";
}

/** 한국어 주소를 그 언어판 주소로. ("/blog/x", "en") → "/en/blog/x", ("/", "ja") → "/ja" */
export function localizePath(path: string, lang: Lang): string {
  if (lang === DEFAULT_LANG) return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}

/** 언어가 맞지 않는 방문자에게 보일 판. 영어판이 있으면 영어, 없으면 한국어 */
export function xDefaultLang(langs: readonly Lang[]): Lang {
  return langs.includes("en") ? "en" : DEFAULT_LANG;
}

/**
 * hreflang 묶음. 실제로 있는 판만 넣는다. 판이 하나뿐이거나 공개 전이면 undefined 라서 태그가 나오지 않는다.
 * @param path 한국어판 주소 ("/blog/x")
 */
export function languageAlternates(path: string, langs: readonly Lang[], isPublic: boolean = I18N_PUBLIC): Record<string, string> | undefined {
  const present = LANGS.filter((lang) => langs.includes(lang));
  if (!isPublic || present.length < 2) return undefined;
  return {
    ...Object.fromEntries(present.map((lang) => [lang, localizePath(path, lang)])),
    "x-default": localizePath(path, xDefaultLang(present)),
  };
}
