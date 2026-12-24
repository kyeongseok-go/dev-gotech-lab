import type { AiMap, MapField, Tool } from "./types";

/** 최근에 바뀐 순서. 날짜를 확인하지 못한 도구는 뒤에, 같은 날이면 이름순. 특정 회사가 늘 앞에 오지 않는다 */
export const byRecent = (tools: readonly Tool[]): Tool[] =>
  [...tools].sort((a, b) => (b.latest?.date ?? "").localeCompare(a.latest?.date ?? "") || a.name.localeCompare(b.name, "ko"));

/** 홈에 싣는 도구: 고르는 법이 먼저 권한 것, 대안, 나머지는 최근 순 */
export function picksForHome(field: MapField, count: number): Tool[] {
  const named = [...field.picks.map((p) => p.pick), ...field.picks.map((p) => p.alternative)];
  const chosen = named.flatMap((id) => field.tools.find((t) => t.id === id) ?? []);
  return [...new Set([...chosen, ...field.tools])].slice(0, count);
}

/** 모든 분야에서 최근에 바뀐 도구 */
export function recentTools(map: AiMap, count: number): { field: MapField; tool: Tool }[] {
  const fieldOf = new Map(map.fields.flatMap((field) => field.tools.map((t) => [t.id, field] as const)));
  return byRecent(map.fields.flatMap((f) => f.tools))
    .filter((t) => t.latest?.date)
    .slice(0, count)
    .map((tool) => ({ tool, field: fieldOf.get(tool.id)! }));
}

const pageOf = (url: string) => {
  const { origin, pathname } = new URL(url);
  return origin + pathname.replace(/\/$/, "");
};

/** 추천의 근거가 벤치마크 순위표면, 그 벤치마크가 못 재는 것을 함께 보여 준다 */
export function limitOf(map: AiMap, field: MapField, source: string): { id: string; name: string; misses: string } | null {
  if (field.id === "benchmark") return null;
  const tools = map.fields.find((f) => f.id === "benchmark")?.tools ?? [];
  const found = tools.find((t) => [t.links.site, ...t.sources.map((s) => s.url)].some((url) => url && pageOf(url) === pageOf(source)));
  return found?.misses ? { id: found.id, name: found.name, misses: found.misses } : null;
}

/** 이 블로그에서 그 분야를 다룬 글. 공개 전인 글은 목록에 없으므로 저절로 빠진다 */
const POSTS: readonly { slug: string; field: string; tools: string[] }[] = [
  { slug: "skydive-computer-use-explained", field: "computer", tools: ["openai-skydive", "freefall", "opensky", "deskdive"] },
  { slug: "pickle-ai-agent-explained", field: "assistant", tools: ["pickle"] },
  { slug: "karpathy-wiki-series-01-rag-vs-wiki", field: "knowledge", tools: ["llm-wiki"] },
];

export interface RelatedPost {
  href: string;
  title: string;
  /** 이 글이 다룬 도구 id */
  tools: string[];
}

export function relatedPosts(field: string, published: readonly { slug: string; title: string }[]): RelatedPost[] {
  return POSTS.filter((p) => p.field === field).flatMap(({ slug, tools }) => {
    const post = published.find((p) => p.slug === slug);
    return post ? [{ href: `/blog/${slug}`, title: post.title, tools }] : [];
  });
}
