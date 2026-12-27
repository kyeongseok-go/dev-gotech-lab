/**
 * 글의 대표 그림. 파일은 세 크기를 미리 만들어 둔다(node scripts/cover-images.mjs) —
 * 배포 환경(Cloudflare Workers)의 실시간 이미지 변환에 기대지 않는다.
 *   name.webp(1600px) · name-1080.webp · name-480.webp
 */
export const COVER_DIR = "/images/covers/";
export const COVER_FULL_WIDTH = 1600;
export const COVER_SMALL_WIDTHS = [1080, 480] as const;
const COVER_WIDTHS = [COVER_FULL_WIDTH, ...COVER_SMALL_WIDTHS];
/**
 * 첫 화면 큰 그림의 좁은 화면 폭(sizes). 480px 보다 좁은 세운 휴대폰은 360px 까지만 알려, 3배 화면까지 1080 파일을 고르게 한다.
 * 실제 폭(440px 화면에서 407px)을 그대로 적으면 1600 파일을 받고, 한글 글꼴과 회선을 나눠 쓰는 시간이 길어져 그림이 늦게 뜬다.
 */
export const COVER_NARROW_SIZES = "(min-width: 480px) 94vw, min(100vw - 2rem, 360px)";

/** official = 만든 곳이 공개한 그림이나 실제 화면, generated = AI로 새로 그린 그림 */
export type CoverKind = "official" | "generated";

export interface PostCover {
  /** 가장 큰 파일의 주소 (/images/covers/이름.webp) */
  src: string;
  alt: string;
  kind: CoverKind;
  source?: { name: string; url: string; license: string };
  /** 그림을 오해하지 않게 덧붙이는 한 줄 */
  note?: string;
  width: number;
  height: number;
}

/** 주어진 폭의 파일 주소 */
export function coverFile(src: string, width: number): string {
  return width === COVER_FULL_WIDTH ? src : src.replace(/\.webp$/, `-${width}.webp`);
}

export function coverSrcSet(src: string): string {
  return COVER_WIDTHS.map((width) => `${coverFile(src, width)} ${width}w`).join(", ");
}

/** 공식 그림에는 출처가 있어야 하고, 새로 그린 그림에 남의 출처를 붙이지 않는다 */
export function coverSourceProblem({ kind, source }: Pick<PostCover, "kind" | "source">): string | null {
  if (kind === "official" && !source) return "공식 그림(kind: official)에는 출처(source: name, url, license)를 적어야 합니다";
  if (kind === "generated" && source) return "새로 그린 그림(kind: generated)에는 출처(source)를 적지 않습니다";
  return null;
}

interface CoveredPost {
  slug: string;
  cover?: Pick<PostCover, "src">;
}

/** 한 그림을 여러 글에 돌려쓰면 알린다 */
export function reusedCovers(posts: readonly CoveredPost[]): { from: string; message: string }[] {
  return posts.flatMap((post, i) => {
    const first = post.cover && posts.slice(0, i).find((other) => other.cover?.src === post.cover?.src);
    return first ? [{ from: post.slug, message: `${first.slug} 글과 같은 대표 그림을 씁니다 (${post.cover?.src})` }] : [];
  });
}
