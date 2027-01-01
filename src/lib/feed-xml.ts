import { createElement } from "react";
import { feedComponents } from "@/components/mdx/feed-components";
import { getMdxModule } from "@/generated/mdx/registry";
import { toFeedHtml } from "@/lib/feed-html";
import { DEFAULT_LANG, type Lang } from "@/lib/i18n/config";

/** RSS 피드(한국어 /rss.xml, 언어별 /en/rss.xml …)가 함께 쓰는 XML 도구 */

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** XML 1.0 이 허용하지 않는 제어 문자. CDATA 안에서도 파서가 멈춘다 */
const INVALID_XML_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

/** 본문에 "]]>" 가 있어도 CDATA 가 일찍 닫히지 않게 둘로 나눈다 */
export function toCdata(html: string): string {
  return `<![CDATA[${html.replace(INVALID_XML_CHARS, "").replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;
}

interface FeedBodyInput {
  /** velite 컬렉션 이름. 한국어는 blogs, 번역본은 blogsEn·blogsJa */
  collection?: string;
  slug: string;
  /** 글의 절대 주소 */
  link: string;
  lang?: Lang;
  /** 도판 대체 글 위에 덮어쓸 부품. 번역본 피드가 링크를 그 언어판으로 바꾸는 데 쓴다 */
  components?: Record<string, unknown>;
}

/** 글 본문 전체를 리더용 HTML 로 만든다. 바꾸지 못하는 내용이 있으면 빌드가 실패한다 */
export async function renderFeedBody({ collection = "blogs", slug, link, lang = DEFAULT_LANG, components }: FeedBodyInput): Promise<string> {
  const load = getMdxModule(collection, slug);
  if (!load) throw new Error(`RSS: ${slug} 의 컴파일된 본문이 없습니다`);
  const { default: Post } = await load();
  try {
    return toFeedHtml(createElement(Post, { components: { ...feedComponents(link, lang), ...components } }), link);
  } catch (cause) {
    throw new Error(`RSS: ${slug} 본문을 만들지 못했습니다. 새 MDX 컴포넌트라면 src/components/mdx/feed-components.tsx 에 더하세요.`, { cause });
  }
}
