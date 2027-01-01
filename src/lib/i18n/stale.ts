import { DEFAULT_LANG, LOCALES, type Locale } from "./config";
import { LOCALIZED_FIGURES } from "./figures";

/**
 * 번역본이 원문을 따라가고 있는지.
 *  fresh  번역할 때의 원문과 지금 원문이 같다
 *  drift  원문을 손봤지만 고친 날(updated)은 그대로다. 오타나 링크 손질로 보고 빌드 기록에만 알린다
 *  stale  원문의 고친 날이 번역 뒤로 넘어갔다. 번역 글 위에도 안내를 붙인다
 */
export type TranslationState = "fresh" | "drift" | "stale";

export interface SourcePost {
  slug: string;
  draft: boolean;
  /** 발행일 (ISO) */
  date: string;
  /** 내용을 마지막으로 고친 날 (ISO) */
  updated?: string;
  /** 제목·설명·요약·본문으로 만든 지문 (source-hash.ts) */
  sourceHash: string;
  cover?: { source?: unknown };
}

export interface TranslationDoc {
  slug: string;
  draft: boolean;
  /** 번역할 때 본 원문의 고친 날과 지문 */
  source: { updated: string; hash: string };
  coverAlt?: string;
  coverSource?: unknown;
  /** 본문이 가리키는 글의 slug */
  links: readonly string[];
}

/** 원문에서 마지막으로 내용이 바뀐 날 */
export const sourceDay = (source: Pick<SourcePost, "date" | "updated">): string => source.updated ?? source.date;

const day = (iso: string): string => iso.slice(0, 10);

export function translationState(source: Pick<SourcePost, "date" | "updated" | "sourceHash">, translation: Pick<TranslationDoc, "source">): TranslationState {
  if (source.sourceHash === translation.source.hash) return "fresh";
  // 한쪽은 "2026-03-10", 다른 쪽은 "2026-03-10T00:00:00.000Z" 로 올 수 있어 날짜 부분만 견준다
  return day(sourceDay(source)) > day(translation.source.updated) ? "stale" : "drift";
}

/** 번역본 본문에서 모은 것. 주소는 적힌 그대로, 도판은 <대문자로 시작하는 태그> 이름 */
export interface BodyFacts {
  hrefs: readonly string[];
  figures: readonly string[];
}

const LOCALE_PATH = new RegExp(`^/(?:${LOCALES.join("|")})(?:[/?#]|$)`);

/** 빌드를 멈출 번역본의 잘못. 비어 있으면 정상 */
export function translationProblems(translation: TranslationDoc, source: SourcePost | undefined, posts: readonly Pick<SourcePost, "slug" | "draft">[], body: BodyFacts): string[] {
  if (translation.draft) return [];
  if (!source) return [`원문 content/blog 에 slug 가 ${translation.slug} 인 글이 없습니다`];
  const open = new Set(posts.filter((p) => !p.draft).map((p) => p.slug));
  return [
    ...(source.draft ? ["원문이 아직 초안입니다"] : []),
    ...translation.links.filter((to) => !open.has(to)).map((to) => `/blog/${to} — 없는 글이거나 아직 초안입니다`),
    ...body.hrefs.filter((href) => LOCALE_PATH.test(href)).map((href) => `${href} — 번역본에서도 링크는 /blog/… 로 적습니다. 화면이 그 언어판이 있으면 알아서 바꿉니다`),
    ...(source.cover && !translation.coverAlt ? ["원문에 대표 그림이 있으니 그림의 대체 글(coverAlt)을 적어 주세요"] : []),
    ...(source.cover?.source && !translation.coverSource ? ["원문 대표 그림에 출처가 있으니 coverSource(name, license)를 적어 주세요"] : []),
    ...body.figures.filter((name) => !LOCALIZED_FIGURES.includes(name)).map((name) => `<${name}> 는 아직 번역하지 않은 도판입니다 (src/lib/i18n/figures.ts 의 LOCALIZED_FIGURES)`),
  ];
}

const STATE_WORD: Record<TranslationState, string> = {
  fresh: "최신",
  drift: "어긋남 (원문을 손봤습니다. 번역을 확인하고 source.hash 를 맞춰 주세요)",
  stale: "낡음 (원문의 고친 날이 번역 뒤입니다. 다시 번역해 주세요)",
};

export interface StatusRow {
  lang: Locale;
  slug: string;
  state: TranslationState;
  /** 지금 원문의 지문. 번역을 확인한 뒤 source.hash 에 적을 값 */
  hash: string;
}

/** 빌드 기록에 찍는 번역 상태 표 */
export function statusLines(rows: readonly StatusRow[]): string[] {
  const width = Math.max(0, ...rows.map((row) => row.lang.length + row.slug.length + 1));
  return rows.map(({ lang, slug, state, hash }) => `  ${`${lang}/${slug}`.padEnd(width)}  ${STATE_WORD[state]}${state === "fresh" ? "" : ` → 지금 원문 지문 ${hash}`}`);
}

/** 원문 언어 표시. hreflang 과 "(Korean)" 표시에 쓴다 */
export const SOURCE_LANG = DEFAULT_LANG;
