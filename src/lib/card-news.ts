/**
 * 카드뉴스 표시 계층 유틸.
 * 원문 데이터(src/app/card-news/page.tsx 의 CARD_NEWS_DATA)는 그대로 두고,
 * 화면에 보일 때만 엔티티 디코드·문장 단위 발췌·출처 분류를 한다.
 */

/** 대표 이미지의 내력 — scripts/card-images 가 넣는다. 없으면 예전 방식으로 만든 그림이다 */
export interface CoverImage {
  /** scene: 새로 그린 그림에 회사 이름을 얹은 것, official: 공식 자료, code: 로고·제목·숫자를 코드로 조판한 것 */
  kind: "scene" | "official" | "code";
  /** 공유 미리보기용 JPEG. 코드로 조판한 그림은 image_url 하나를 화면과 공유에 함께 쓴다 */
  share?: string;
  /** 그림 속 짧은 제목 */
  head?: string[];
  alt?: string;
  made_by?: string;
  /** 그림에 공식 로고를 쓴 회사·제품. 로고 대신 이름을 글자로 적은 그림에는 없다 */
  logo?: { name: string; owner: string; credit?: string };
  credit?: { text: string; license: string; url: string };
}

export interface CardNewsItem {
  id: number;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: "ai" | "dev" | "trend" | "news";
  image_url: string | null;
  external_link: string | null;
  tags: string[];
  created_at: string;
  span: string;
  /** 원문 제목. 카드 제목을 우리말로 새로 쓴 카드에만 있다 */
  original_title?: string;
  /** 원문을 읽고 우리말로 새로 쓴 요점 3~5개. 원문 대조를 통과한 것만 */
  points?: string[];
  /** 왜 중요한가 한 문장 — 파이프라인이 원문과 대조해 통과한 것만 (2026-12 이후 카드) */
  why?: string;
  /** 원문에 있는 핵심 숫자와 짧은 설명 */
  key_numbers?: { value: string; label: string }[];
  /** 같은 단위로 견줄 수 있는 값 2~4개 */
  comparison?: { label: string; items: { name: string; value: string }[] };
  cover?: CoverImage;
}

/** 공유 이미지 한 변(px) — scripts/card-images/picture.py 의 SHARE_SIZE, 예전 그림은 600 */
export const SHARE_IMAGE_SIZE = 800;
export const OLD_IMAGE_SIZE = 600;

/** 상세의 "그림" 칸 문구 */
export const COVER_KIND_LABEL: Record<CoverImage["kind"], string> = {
  scene: "내용에 맞춰 AI로 그린 그림",
  official: "공식 자료",
  code: "회사 이름과 핵심 낱말을 코드로 조판",
};

/** 공식 로고가 든 그림을 보여 주는 화면마다 붙이는 표기 */
export const LOGO_NOTICE = "로고는 각 회사의 상표이며, GoTechy는 해당 회사와 제휴 관계가 아닙니다.";

export const CATEGORY_LABEL: Record<string, string> = {
  ai: "AI",
  dev: "개발",
  trend: "트렌드",
  news: "뉴스",
};

/* ── 문구 정리 ─────────────────────────────────────────── */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

/** HTML 엔티티 디코드 — `&amp;quot;` 같은 이중 인코딩도 풀릴 때까지 반복(최대 3회) */
export function decodeEntities(input: string): string {
  let out = input;
  for (let i = 0; i < 3; i++) {
    const next = out.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
      if (code[0] === "#") {
        const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      }
      return NAMED_ENTITIES[code.toLowerCase()] ?? m;
    });
    if (next === out) break;
    out = next;
  }
  return out;
}

/** 표시용 정리: 엔티티 디코드 + 폭 없는 공백 제거 + 공백 정규화 */
export function cleanText(input: string): string {
  return decodeEntities(input)
    .replace(/[​-‍﻿]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/* ── 피드가 덧붙인 문구 걷어 내기 ── */

const HN_REACTION = /Points:\s*(\d+)\s*#\s*Comments:\s*(\d+)/i;
/** 내용이 아니라 피드·행사 안내인 구절 */
const FEED_NOISE: RegExp[] = [
  /(?:Article|Comments) URL:\s*\S+/gi,
  /Points:\s*\d+/gi,
  /#\s*Comments:\s*\d+/gi,
  /^Release:\s*\S+\s+v?\d\S*\s*/i,
  /^\s*TL;?DR\s*[:\-]?\s*/i,
  /^네이버 사내 [^.]{0,80}(?:공개|공유)합니다\.\s*/,
  /^발표 내용\s*/,
  /\s*발표 대상 .*$/,
  /https?:\/\/\S+/gi,
  /글\.\s*[^/.]{1,20}\/\s*[가-힣 ]{1,12}팀\s*/,
  /^(?:들어가며[:.]?|안녕하세요[.,]?)\s*/,
];

export interface Reaction {
  points: number;
  comments: number;
}

/** Hacker News 피드가 요약 자리에 남긴 추천·댓글 수 */
export function getReaction(summary: string): Reaction | null {
  const m = summary.match(HN_REACTION);
  return m ? { points: Number(m[1]), comments: Number(m[2]) } : null;
}

/** 요약에서 피드 문구와 앞머리에 되풀이된 제목을 뺀 본문. 남는 내용이 없으면 빈 문자열 */
export function summaryBody(title: string, summary: string): string {
  const cleanTitle = cleanText(title);
  const text = cleanText(summary);
  const rest = text.startsWith(cleanTitle) ? text.slice(cleanTitle.length).replace(/^[\s.:—-]+/, "") : text;
  // 소문자로 이어지면 제목이 아니라 같은 문장의 앞부분이다
  const start = /^[a-z]/.test(rest) ? text : rest;
  const body = FEED_NOISE.reduce((out, noise) => out.replace(noise, " ").trim(), start);
  // 피드가 문단을 붙여 "예요.대부분" 처럼 된 곳을 띄운다
  return cleanText(body.replace(/([가-힣])\.(?=[가-힣])/g, "$1. "));
}

const SENTENCE_END = /[.!?。！？…]["”’')\]]?$/;

/** 문장 끝으로 보면 안 되는 약어 (Albertsons Cos. is …) */
const ABBREVIATION_END = /\b(?:Cos|Co|Inc|Corp|Ltd|LLC|Jr|Sr|Mr|Mrs|Ms|Dr|Prof|St|vs|etc|approx|e\.g|i\.e|U\.S|U\.K|No|Vol|Fig)\.$/i;

/** 문장 단위로 나눔 (마침표·물음표·느낌표 뒤 공백 기준, 약어·소문자 이어짐은 합친다) */
export function splitSentences(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?。！？…]["”’')\]]?)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const merged: string[] = [];
  for (const part of parts) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && (ABBREVIATION_END.test(prev) || /^[a-z]/.test(part))) {
      merged[merged.length - 1] = `${prev} ${part}`;
    } else {
      merged.push(part);
    }
  }
  return merged;
}

/**
 * 원문 발췌 — 완결된 문장만 maxChars 안에서 이어 붙인다(첫 문장은 maxChars×1.5 까지 허용).
 * 파이프라인이 원문 240자에서 기계적으로 자른 끝 문장(미완결)은 버리고,
 * 첫 문장부터 너무 길면 단어 경계에서 자르고 "…" 를 붙인다.
 */
export function excerpt(raw: string, maxChars = 140): { text: string; truncated: boolean } {
  const text = cleanText(raw);
  if (!text) return { text: "", truncated: false };
  const sentences = splitSentences(text);
  const complete = sentences.filter((s, i) => i < sentences.length - 1 || SENTENCE_END.test(s));
  // 첫 완결 문장은 hardMax(=maxChars×1.5) 이내면 통째로 둔다 — 문장 중간에서 끊지 않기 위해
  const hardMax = Math.round(maxChars * 1.5);
  let out = complete[0] && complete[0].length <= hardMax ? complete[0] : "";
  for (const s of complete.slice(out ? 1 : 0)) {
    if (!out) break;
    const next = `${out} ${s}`;
    if (next.length > maxChars) break;
    out = next;
  }
  if (out) return { text: out, truncated: out.length < text.length };
  const head = (complete[0] ?? text).slice(0, maxChars);
  const cut = head.lastIndexOf(" ") > maxChars * 0.6 ? head.slice(0, head.lastIndexOf(" ")) : head;
  return { text: `${cut.replace(/[,.;:\s]+$/, "")}…`, truncated: true };
}

/* ── 출처 분류 ─────────────────────────────────────────── */

export type SourceKind = "official" | "community" | "korean" | "media";

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  official: "공식 발표",
  community: "커뮤니티",
  korean: "국내 테크블로그",
  media: "블로그·언론",
};

const KNOWN_SOURCES: Record<string, { name: string; kind: SourceKind }> = {
  "openai.com": { name: "OpenAI", kind: "official" },
  "cdn.openai.com": { name: "OpenAI", kind: "official" },
  "anthropic.com": { name: "Anthropic", kind: "official" },
  "claude.com": { name: "Claude", kind: "official" },
  "platform.claude.com": { name: "Claude Docs", kind: "official" },
  "blog.google": { name: "Google", kind: "official" },
  "github.blog": { name: "GitHub Blog", kind: "official" },
  "huggingface.co": { name: "Hugging Face", kind: "official" },
  "stability.ai": { name: "Stability AI", kind: "official" },
  "nvidianews.nvidia.com": { name: "NVIDIA", kind: "official" },
  "kimi.com": { name: "Kimi", kind: "official" },
  "reactnative.dev": { name: "React Native", kind: "official" },
  "ziglang.org": { name: "Zig", kind: "official" },
  "elixir-lang.org": { name: "Elixir", kind: "official" },
  "opencv.org": { name: "OpenCV", kind: "official" },
  "brew.sh": { name: "Homebrew", kind: "official" },
  "openwrt.org": { name: "OpenWrt", kind: "official" },
  "av2.aomedia.org": { name: "AOMedia", kind: "official" },
  "simonwillison.net": { name: "Simon Willison", kind: "media" },
  "github.com": { name: "GitHub", kind: "media" },
  "news.ycombinator.com": { name: "Hacker News", kind: "community" },
  "x.com": { name: "X", kind: "community" },
  "twitter.com": { name: "X", kind: "community" },
  "d2.naver.com": { name: "NAVER D2", kind: "korean" },
  "tech.kakao.com": { name: "카카오 기술 블로그", kind: "korean" },
  "toss.tech": { name: "토스 기술 블로그", kind: "korean" },
  "techblog.woowahan.com": { name: "우아한형제들 기술 블로그", kind: "korean" },
  "techblog.lycorp.co.jp": { name: "LY Corporation Tech Blog", kind: "korean" },
  "techblog.gccompany.co.kr": { name: "여기어때 기술 블로그", kind: "korean" },
  "techblog.musinsa.com": { name: "무신사 테크 블로그", kind: "korean" },
  "clova.ai": { name: "NAVER CLOVA", kind: "korean" },
};

const REDDIT_MEDIA_HOSTS = new Set(["i.redd.it", "v.redd.it", "preview.redd.it"]);

export interface CardSource {
  name: string;
  kind: SourceKind;
  host: string;
  /** Reddit 이미지·영상 파일 직링크 (기사 원문이 아님) */
  isMediaLink: boolean;
}

export function getSource(link: string | null): CardSource | null {
  if (!link) return null;
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  if (REDDIT_MEDIA_HOSTS.has(host)) {
    return { name: "Reddit", kind: "community", host, isMediaLink: true };
  }
  if (host === "reddit.com" || host.endsWith(".reddit.com")) {
    const sub = url.pathname.match(/^\/r\/([^/]+)/)?.[1];
    return { name: sub ? `Reddit r/${sub}` : "Reddit", kind: "community", host, isMediaLink: false };
  }
  const known = KNOWN_SOURCES[host];
  if (known) return { ...known, host, isMediaLink: false };
  return { name: host, kind: "media", host, isMediaLink: false };
}

/* ── 태그 ───────────────────────────────────────── */

const TAG_STOPWORDS = new Set(["show", "hn", "introducing", "the", "how", "open", "part", "기술", "트렌드", "english", "a", "new"]);

export function isMeaningfulTag(tag: string): boolean {
  return !TAG_STOPWORDS.has(tag.trim().toLowerCase());
}

/** 갤러리 필터용 대표 태그 (minCount 이상 등장) */
export function getPopularTags(items: CardNewsItem[], minCount = 3, limit = 16): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of new Set(item.tags)) {
      if (isMeaningfulTag(tag)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= minCount)
    // localeCompare 는 서버(Node ICU)·브라우저 결과가 달라 하이드레이션이 깨진다 → 코드 포인트 비교
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, limit)
    .map(([t]) => t);
}

/** 카드 표시 모델 — 한 곳에서 계산해 갤러리·상세·슬라이드가 같은 값을 쓰게 한다 */
export function toCardView(item: CardNewsItem) {
  const title = cleanText(item.title);
  const body = summaryBody(item.title, item.summary);
  const summary = excerpt(body);
  return {
    ...item,
    title,
    /** 피드 문구를 걷어 낸 요약 전체 */
    body,
    reaction: getReaction(item.summary),
    excerpt: summary.text,
    excerptTruncated: summary.truncated,
    source: getSource(item.external_link),
    points: (item.points ?? []).map(cleanText).filter(Boolean),
    original_title: item.original_title ? cleanText(item.original_title) : undefined,
    tags: [...new Set(item.tags.map((t) => cleanText(t)))].filter(Boolean),
    dateDot: item.created_at.slice(0, 10).replaceAll("-", "."),
    serial: `#${String(item.id).padStart(3, "0")}`,
    image_alt: item.cover?.alt ?? "대표 이미지",
  };
}

export type CardView = ReturnType<typeof toCardView>;

/**
 * 목록(갤러리) 카드 모델 — 서버(빌드 시점)에서 한 번 계산해 클라이언트로는 화면에 쓰는 필드만 보낸다.
 * 원문 요약·본문 전체와 클라이언트 쪽 재계산(문장 분리·엔티티 디코드)을 페이지 페이로드에서 뺀다.
 */
export function toGalleryCard(item: CardNewsItem) {
  const { id, title, original_title, excerpt, category, image_url, tags, dateDot, serial, source, image_alt } = toCardView(item);
  return { id, title, original_title, excerpt, category, image_url, image_alt, tags, dateDot, serial, source };
}

export type GalleryCard = ReturnType<typeof toGalleryCard>;

/* ── 목록 페이로드 고정 ────────────────────────────────── */

/** 목록 첫 화면에서 크게 보여 주는 최신 카드 수 */
export const GALLERY_LEAD_COUNT = 1;
/** 목록에서 한 번에 보여줄 줄 수 */
export const GALLERY_PAGE_SIZE = 24;
/**
 * 목록 HTML/RSC 에는 첫 화면 카드만 싣는다 — 카드 수가 늘어도 /card-news 응답 크기가 그대로이게.
 * 전체 표시 모델은 빌드 때 만든 정적 JSON(아래 주소)으로 분리해 필터·검색·더 보기를 처음 쓸 때 한 번 불러온다.
 */
export const GALLERY_INITIAL_COUNT = GALLERY_LEAD_COUNT + GALLERY_PAGE_SIZE;
export const CARD_INDEX_URL = "/card-news/index.json";

/** 분류별 카드 수 (분류 버튼 숫자용 — 전체 목록을 불러오기 전에도 정확해야 한다) */
export function countByCategory(items: CardNewsItem[]): Record<string, number> {
  const counts: Record<string, number> = { all: items.length };
  for (const item of items) counts[item.category] = (counts[item.category] ?? 0) + 1;
  return counts;
}
