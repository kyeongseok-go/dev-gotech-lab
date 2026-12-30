import { SITE_URL } from "./constants";

/** rehype 트리에서 링크를 찾는 데 필요한 만큼의 모양 */
interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  /** MDX 안에 직접 쓴 JSX (<Card href="…">) 의 속성 */
  attributes?: { type: string; name?: string; value?: unknown }[];
  children?: HastNode[];
}

/** 링크 주소가 가리키는 글의 slug. 글 주소가 아니면(목록, 필터, 바깥 주소) null. 오타를 찾을 수 있게 적힌 그대로 돌려준다 */
export function postSlugFromHref(href: string): string | null {
  const base = new URL("/blog/", SITE_URL);
  if (!URL.canParse(href, base)) return null;
  const url = new URL(href, base);
  if (url.host !== base.host || !url.pathname.startsWith(base.pathname)) return null;
  const slug = url.pathname.slice(base.pathname.length).replace(/\/+$/, "");
  try {
    return decodeURIComponent(slug) || null;
  } catch {
    return slug;
  }
}

/** JSX 속성값: href="…" 는 문자열, href={"…"} 는 원문이 든 노드로 온다 */
function jsxHref(node: HastNode): string | null {
  const value = node.attributes?.find((a) => a.type === "mdxJsxAttribute" && a.name === "href")?.value;
  if (typeof value === "string") return value;
  const source = (value as { value?: string } | null | undefined)?.value?.trim();
  return source?.match(/^(["'`])([^"'`$]*)\1$/)?.[2] ?? null;
}

function hrefsIn(node: HastNode): string[] {
  const own = node.tagName === "a" ? node.properties?.href : jsxHref(node);
  return [...(typeof own === "string" ? [own] : []), ...(node.children ?? []).flatMap(hrefsIn)];
}

/** MDX 안에 쓴 도판(<Callout>, <FlowSteps> …)의 이름 */
function figuresIn(node: HastNode & { name?: string | null }): string[] {
  const own = node.type.startsWith("mdxJsx") && node.name && /^[A-Z]/.test(node.name) ? [node.name] : [];
  return [...own, ...(node.children ?? []).flatMap(figuresIn)];
}

/** 본문에서 모은 나머지: 적힌 그대로의 링크 주소와 쓰인 도판 이름 */
export interface BodyScan {
  hrefs: string[];
  figures: string[];
}

/**
 * 본문이 가리키는 글을 나온 순서대로 한 번씩 모으는 rehype 플러그인.
 * MDX 가 해석을 끝낸 트리를 보므로 코드·주석·이미지는 걸리지 않고 참조형 링크도 풀려 있다.
 */
export function rehypePostLinks(report: (filePath: string, slugs: string[], scan: BodyScan) => void) {
  return (tree: unknown, file: { path: string }) => {
    const hrefs = hrefsIn(tree as HastNode);
    const slugs = hrefs.map(postSlugFromHref);
    report(file.path, [...new Set(slugs.filter((slug) => slug !== null))], { hrefs, figures: [...new Set(figuresIn(tree as HastNode))] });
  };
}

interface LinkingPost {
  slug: string;
  draft: boolean;
  links: readonly string[];
}

/** 공개 글이 없는 글이나 초안을 가리키면 그 목록. 초안끼리는 아직 이어지지 않아도 된다 */
export function brokenPostLinks(posts: readonly LinkingPost[]): { from: string; message: string }[] {
  const drafts = new Set(posts.filter((p) => p.draft).map((p) => p.slug));
  const known = new Set(posts.map((p) => p.slug));
  return posts
    .filter((p) => !p.draft)
    .flatMap((p) =>
      p.links
        .filter((to) => !known.has(to) || drafts.has(to))
        .map((to) => ({ from: p.slug, message: `/blog/${to} — ${drafts.has(to) ? "아직 초안인 글입니다" : "없는 글입니다"}` })),
    );
}
