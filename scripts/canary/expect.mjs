/** 저장소의 글과 카드에서 "운영에 있어야 하는 주소"를 뽑는다. 의존성 없이 돌도록 원본 파일을 그대로 읽는다 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const PAGES = ["/", "/blog", "/card-news", "/ai-map", "/graph", "/projects", "/showcase"];
const CARD_BLOCK = /\/\* TECH-NEWS-PIPELINE-DATA:START \*\/([\s\S]*?)\/\* TECH-NEWS-PIPELINE-DATA:END \*\//;

const field = (head, name) => head.match(new RegExp(`^${name}:\\s*["']?([^"'\\s#]+)`, "m"))?.[1];

/** 초안을 뺀 공개 글의 slug */
export function publishedSlugs(root) {
  const dir = path.join(root, "content", "blog");
  return readdirSync(dir, { recursive: true })
    .filter((name) => name.endsWith(".mdx"))
    .flatMap((name) => {
      const head = readFileSync(path.join(dir, name), "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
      const slug = field(head, "slug");
      if (!slug) throw new Error(`${name}: slug 를 찾지 못했습니다`);
      return field(head, "draft") === "true" ? [] : [slug];
    })
    .sort();
}

export function latestCardId(root) {
  const block = readFileSync(path.join(root, "src", "app", "card-news", "page.tsx"), "utf8").match(CARD_BLOCK)?.[1] ?? "";
  const ids = [...block.matchAll(/^\s*"?id"?:\s*(\d+)/gm)].map((m) => Number(m[1]));
  if (ids.length === 0) throw new Error("카드뉴스 데이터에서 번호를 찾지 못했습니다");
  return Math.max(...ids);
}

/** 주소마다 200 말고도 꼭 들어 있어야 하는 글자를 함께 적는다 */
export function expectedTargets(root) {
  const posts = publishedSlugs(root).map((slug) => `/blog/${slug}`);
  if (posts.length === 0) throw new Error("공개 글을 하나도 찾지 못했습니다");
  const card = `/card-news/${latestCardId(root)}`;
  const contains = { "/blog": posts.map((p) => `href="${p}"`), "/card-news": [`href="${card}"`] };
  const page = (route) => ({ route, kind: "page", contains: contains[route] ?? [] });
  return [
    ...[...PAGES, ...posts, card].map(page),
    { route: "/rss.xml", kind: "feed", contains: posts.map((p) => `${p}<`) },
    { route: "/sitemap.xml", kind: "feed", contains: posts.map((p) => `${p}<`) },
  ];
}
