import { Fragment, isValidElement, type ReactNode } from "react";

/**
 * React 요소를 RSS 본문용 HTML 문자열로 바꾼다.
 * App Router 라우트는 react-dom/server 를 가져올 수 없고, 리더에는 태그와 주소만 있으면 되므로 직접 훑는다.
 * 모르는 태그는 조용히 버리지 않고 오류를 내 빌드를 멈춘다.
 */

type Props = Record<string, unknown> & { children?: ReactNode };

/** 태그별로 남길 속성(React 이름). 여기 없는 속성(class, style, id, data-*, 이벤트)은 모두 버린다 */
const TAGS: Record<string, readonly string[]> = {
  h1: [], h2: [], h3: [], h4: [], h5: [], h6: [],
  p: [], br: [], hr: [], blockquote: [], figure: [], figcaption: [],
  section: [], // 각주 묶음
  ul: [], ol: ["start"], li: [],
  strong: [], em: [], del: [], sub: [], sup: [], kbd: [], code: [], pre: [],
  table: [], thead: [], tbody: [], tr: [], th: ["colSpan", "rowSpan"], td: ["colSpan", "rowSpan"],
  a: ["href", "title"],
  img: ["src", "alt", "title", "width", "height"],
};
const VOID_TAGS = new Set(["br", "hr", "img"]);
const URL_ATTRIBUTES = new Set(["href", "src"]);
const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function absoluteUrl(value: string, baseUrl: string): string {
  const url = new URL(value, baseUrl);
  if (!SAFE_PROTOCOLS.has(url.protocol)) throw new Error(`RSS 본문에 실을 수 없는 주소입니다: ${value}`);
  return url.href;
}

function attributesOf(tag: string, props: Props, baseUrl: string): string {
  return TAGS[tag]
    .filter((name) => props[name] != null)
    .map((name) => {
      const value = String(props[name]);
      return ` ${name.toLowerCase()}="${escapeHtml(URL_ATTRIBUTES.has(name) ? absoluteUrl(value, baseUrl) : value)}"`;
    })
    .join("");
}

function tagToHtml(tag: string, props: Props, baseUrl: string): string {
  if ("dangerouslySetInnerHTML" in props) throw new Error(`RSS 본문은 dangerouslySetInnerHTML 을 싣지 않습니다: <${tag}>`);
  // 리더는 입력칸을 지우므로 체크리스트(- [x])의 상태를 글자로 남긴다
  if (tag === "input" && props.type === "checkbox") return props.checked ? "☑" : "☐";
  const children = toFeedHtml(props.children, baseUrl);
  // 코드 색칠용 span 은 색을 빼면 쓸모가 없어 글자만 남긴다. rehype-pretty-code 가 빈 줄에 채운 공백은 되돌린다
  if (tag === "span") return "data-line" in props && children === " " ? "" : children;
  if (!Object.hasOwn(TAGS, tag)) {
    throw new Error(`RSS 본문에서 처리 방법을 모르는 태그입니다: <${tag}>. src/lib/feed-html.ts 의 TAGS 에 더하세요.`);
  }
  const open = `<${tag}${attributesOf(tag, props, baseUrl)}>`;
  return VOID_TAGS.has(tag) ? open : `${open}${children}</${tag}>`;
}

/** @param baseUrl 글의 절대 주소. 상대 주소와 #위치 는 이 주소를 기준으로 푼다 */
export function toFeedHtml(node: ReactNode, baseUrl: string): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return escapeHtml(String(node));
  if (Array.isArray(node)) return node.map((child: ReactNode) => toFeedHtml(child, baseUrl)).join("");
  if (!isValidElement<Props>(node)) throw new Error("RSS 본문으로 바꿀 수 없는 값입니다");

  const { type, props } = node;
  if (type === Fragment) return toFeedHtml(props.children, baseUrl);
  if (typeof type === "string") return tagToHtml(type, props, baseUrl);
  if (typeof type === "function") return toFeedHtml((type as (props: Props) => ReactNode)(props), baseUrl);
  throw new Error("RSS 본문에서 처리 방법을 모르는 컴포넌트입니다");
}
