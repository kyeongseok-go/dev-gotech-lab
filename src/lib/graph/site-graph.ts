import { CARD_NEWS_DATA } from "@/app/card-news/page";
import { SHOWCASE_PROJECT_LINKS } from "@/lib/case-studies";
import { toCardView } from "@/lib/card-news";
import { getBodyLinks, getNotes, getPublishedBlogs, getPublishedProjects, getPublishedShowcase } from "@/lib/content";
import { POST_PROJECT_LINKS, SERIES } from "@/lib/series";
import { buildGraph, type DocLink, type GraphData, type SourceDoc } from "./build-graph";

/** 카드가 계속 쌓여도 페이지 크기가 늘지 않도록 최근 것만 싣는다 */
const RECENT_CARDS = 90;

const dot = (iso: string) => iso.slice(0, 10).replaceAll("-", ".");

/** 공개 글·프로젝트·쇼케이스·노트·최근 카드만 쓴다. 비공개 위키(Obsidian)는 읽지 않고, 노트도 content/notes 에 옮겨 적은 것만 싣는다 */
export function collectDocs(): SourceDoc[] {
  const posts = getPublishedBlogs().map((p): SourceDoc => ({
    kind: "post", slug: p.slug, title: p.title, summary: p.description ?? "", href: `/blog/${p.slug}`,
    terms: p.tags, date: dot(p.date),
  }));
  const projects = getPublishedProjects().map((p): SourceDoc => ({
    kind: "project", slug: p.slug, title: p.title, summary: p.summary, href: `/projects/${p.slug}`, terms: p.techStack,
  }));
  // 프로젝트와 같은 결과물을 가리키는 쇼케이스는 점이 두 개로 보이므로 프로젝트만 남긴다
  const showcase = getPublishedShowcase().filter((s) => !SHOWCASE_PROJECT_LINKS[s.slug]).map((s): SourceDoc => ({
    kind: "showcase", slug: s.slug, title: s.title, summary: s.summary, href: `/showcase/${s.slug}`, terms: s.stack,
  }));
  const notes = getNotes().map((n): SourceDoc => ({
    kind: "note", slug: n.slug, title: n.title, summary: n.summary, href: `/graph/${n.slug}`, terms: n.tags, date: dot(n.updated),
  }));
  const cards = [...CARD_NEWS_DATA]
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : b.id - a.id))
    .slice(0, RECENT_CARDS)
    .map((item): SourceDoc => {
      const view = toCardView(item);
      return {
        kind: "card", slug: String(item.id), title: view.title, summary: view.source ? `출처 ${view.source.name}` : "",
        href: `/card-news/${item.id}`, terms: view.tags, date: view.dateDot,
      };
    });
  return [...posts, ...projects, ...showcase, ...notes, ...cards];
}

/** 글 → 다룬 프로젝트, 연재의 앞뒤 편, 노트 → 이어 읽을 기록 */
export function collectDocLinks(): DocLink[] {
  const toProjects = Object.entries(POST_PROJECT_LINKS).flatMap(([post, projects]) =>
    projects.map((project): DocLink => [`post:${post}`, `project:${project}`]),
  );
  const inSeries = SERIES.flatMap((def) => {
    const order = (slug: string) => Number(def.pattern.exec(slug)?.[1] ?? 0);
    const slugs = getPublishedBlogs().map((p) => p.slug).filter((s) => def.pattern.test(s)).sort((a, b) => order(a) - order(b));
    return slugs.slice(1).map((slug, i): DocLink => [`post:${slugs[i]}`, `post:${slug}`]);
  });
  const fromNotes = getNotes().flatMap((n) => n.related.map((id): DocLink => [`note:${n.slug}`, id]));
  return [...toProjects, ...inSeries, ...fromNotes, ...getBodyLinks()];
}

export function getSiteGraph(): GraphData {
  return buildGraph(collectDocs(), collectDocLinks());
}
