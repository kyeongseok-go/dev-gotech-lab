/**
 * 테스트가 기대값을 계산할 때 쓰는 사이트 데이터.
 * 화면이 쓰는 원본(.velite JSON, 카드뉴스 page.tsx 데이터 마커 구간)을 그대로 읽어
 * "데이터에 있는 만큼 화면에 나와야 한다"를 검증한다. (`pnpm content` 이후 실행)
 */
import fs from "node:fs";
import path from "node:path";
import { loadMap } from "../../src/lib/ai-map/load";
import { toCardView, type CardNewsItem } from "../../src/lib/card-news";
import { hasShowcaseDetail } from "../../src/lib/case-studies";

const ROOT = path.resolve(__dirname, "..", "..");

/** 운영 주소 — canonical·사이트맵·공유 링크가 가리켜야 하는 곳 */
export const PRODUCTION_ORIGIN = (process.env.E2E_SITE_URL ?? "https://gotech.blog").replace(/\/$/, "");

export interface BlogDoc {
  title: string;
  slug: string;
  date: string;
  description?: string;
  category?: string;
  tags: string[];
  draft: boolean;
  body: string;
  tldr?: string[];
  /** 본문이 가리키는 다른 글의 slug */
  links: string[];
  updated?: string;
  changes: { date: string; note: string }[];
  cover?: {
    src: string;
    alt: string;
    kind: "official" | "generated";
    source?: { name: string; url: string; license: string };
    note?: string;
    width: number;
    height: number;
  };
}

export interface ProjectDoc {
  title: string;
  slug: string;
  summary: string;
  draft: boolean;
  featured: boolean;
  repoUrl?: string;
  demoUrl?: string;
}

export interface ShowcaseDoc {
  title: string;
  slug: string;
  summary: string;
  draft: boolean;
  featured: boolean;
  status: string;
  externalUrl?: string;
  repoUrl?: string;
}

/** 지식 그래프에서 여는 짧은 노트 */
export interface NoteDoc {
  title: string;
  slug: string;
  summary: string;
  tags: string[];
  updated: string;
  /** 이어 읽을 기록. 그래프 노드 id (post:…, project:…, note:…) */
  related: string[];
}

function readJson<T>(rel: string): T {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) {
    throw new Error(`${rel} 이 없습니다. E2E 전에 \`pnpm content\`(또는 \`pnpm build\`)를 실행하세요.`);
  }
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

const byDateDesc = (a: BlogDoc, b: BlogDoc) => new Date(b.date).getTime() - new Date(a.date).getTime();
const featuredFirst = <T extends { featured: boolean }>(a: T, b: T) => (a.featured === b.featured ? 0 : a.featured ? -1 : 1);

const allBlogs = readJson<BlogDoc[]>(".velite/blogs.json");
/** 공개 글 — 화면과 같은 최신순 */
export const blogs = allBlogs.filter((b) => !b.draft).sort(byDateDesc);
export const draftBlogs = allBlogs.filter((b) => b.draft);
export const projects = readJson<ProjectDoc[]>(".velite/projects.json").filter((p) => !p.draft).sort(featuredFirst);
export const showcaseAll = readJson<ShowcaseDoc[]>(".velite/showcase.json").filter((s) => !s.draft).sort(featuredFirst);
/** 상세 페이지가 있는 것만. 프로젝트와 같은 결과물은 상세가 없고 프로젝트로 옮겨 간다 */
export const showcase = showcaseAll.filter((s) => hasShowcaseDetail(s.slug));
export const notes = readJson<NoteDoc[]>(".velite/notes.json");

/** 카드뉴스 원본 — publish.py 가 관리하는 마커 구간을 merge_and_publish.py 와 같은 방식으로 파싱 */
function readCards(): CardNewsItem[] {
  const src = fs.readFileSync(path.join(ROOT, "src/app/card-news/page.tsx"), "utf8");
  const m = src.match(/\/\* TECH-NEWS-PIPELINE-DATA:START \*\/([\s\S]*?)\/\* TECH-NEWS-PIPELINE-DATA:END \*\//);
  if (!m) throw new Error("카드뉴스 데이터 마커를 찾지 못했습니다");
  const json = `[${m[1]}]`
    .replace(/^\s*(\w+):/gm, (_, k: string) => `"${k}":`)
    // 문자열은 그대로 두고 그 밖의 마지막 쉼표만 지운다
    .replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, text?: string) => text ?? "");
  return JSON.parse(json) as CardNewsItem[];
}
export const cards = readCards();
export const cardViews = cards.map(toCardView);

export const STATIC_ROUTES = [
  "/",
  "/blog",
  "/card-news",
  "/graph",
  "/projects",
  "/showcase",
  "/services",
  "/services/news",
  "/about",
  "/subscribe",
] as const;

export const blogRoutes = blogs.map((b) => `/blog/${b.slug}`);
export const projectRoutes = projects.map((p) => `/projects/${p.slug}`);
export const showcaseRoutes = showcase.map((s) => `/showcase/${s.slug}`);
export const noteRoutes = notes.map((n) => `/graph/${n.slug}`);
export const cardRoutes = cards.map((c) => `/card-news/${c.id}`);

/** AI 도구 지도와, 자료가 있는 분야마다 한 페이지 */
export const aiMapRoutes = ["/ai-map", ...loadMap().fields.map((f) => `/ai-map/${f.id}`)];

/** 영어·일본어 번역본. 원문이 공개된 것만 화면에 나온다 */
export interface TranslatedDoc {
  title: string;
  slug: string;
  description?: string;
  tldr?: string[];
  tags: string[];
  translated: string;
  source: { updated: string; hash: string };
  draft: boolean;
  body: string;
  links: string[];
}
export const LOCALES = ["en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];
const published = new Set(blogs.map((b) => b.slug));
const translatedOf = (file: string) => readJson<TranslatedDoc[]>(file).filter((d) => !d.draft && published.has(d.slug));
export const translations: Record<Locale, TranslatedDoc[]> = { en: translatedOf(".velite/blogsEn.json"), ja: translatedOf(".velite/blogsJa.json") };
/** 언어판의 홈, 글 목록, 글 상세 */
export const localeRoutes = LOCALES.flatMap((lang) => [`/${lang}`, `/${lang}/blog`, ...translations[lang].map((d) => `/${lang}/blog/${d.slug}`)]);

/** 공개된 모든 페이지 */
export const ALL_ROUTES: string[] = [...STATIC_ROUTES, ...aiMapRoutes, ...blogRoutes, ...projectRoutes, ...showcaseRoutes, ...noteRoutes, ...cardRoutes, ...localeRoutes];

/** 컴파일된 MDX 본문에 코드 블록(rehype-pretty-code)이 있는지 */
export function hasCodeBlock(doc: { body: string }): boolean {
  return doc.body.includes("data-rehype-pretty-code-figure");
}
