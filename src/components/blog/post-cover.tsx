import { COVER_NARROW_SIZES, COVER_SMALL_WIDTHS, coverFile, coverSrcSet, type PostCover } from "@/lib/post-cover";

interface CoverImageProps {
  cover: PostCover;
  /** 화면에서 차지하는 폭 */
  sizes: string;
  /** 제목이 바로 옆에 있으면 비운다 */
  alt: string;
  /** 첫 화면에 보이는 그림만 바로 받는다 */
  priority?: boolean;
}

/** 미리 만들어 둔 세 크기 가운데 브라우저가 맞는 파일을 고른다 */
export function CoverImage({ cover, sizes, alt, priority = false }: CoverImageProps) {
  return (
    // <picture> 로 감싸면 React 가 미리받기 표시를 붙이지 않는다. 붙으면 링크를 미리 준비할 때 다른 글의 큰 그림까지 받는다
    <picture>
      {/* next/image 는 요청마다 서버에서 변환하므로 쓰지 않는다 (src/lib/post-cover.ts) */}
      <img
        src={coverFile(cover.src, COVER_SMALL_WIDTHS[0])}
        srcSet={coverSrcSet(cover.src)}
        sizes={sizes}
        width={cover.width}
        height={cover.height}
        alt={alt}
        loading={priority ? undefined : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
      />
    </picture>
  );
}

/** 그림 아래에 붙는 문구. 다른 언어판은 바꿔 넣는다 */
export interface CoverLabels {
  /** 새로 그린 그림이라는 표시 */
  generated: string;
  /** 출처 이름 앞에 붙는 말 (쌍점까지) */
  source: string;
}

const KO_LABELS: CoverLabels = { generated: "AI로 그린 그림", source: "출처:" };

/** 목록의 큰 그림처럼 링크 안에 들어갈 때 쓰는 글자만 있는 표시 */
export function coverCredit({ kind, source }: PostCover, labels: CoverLabels = KO_LABELS): string {
  return kind === "official" && source ? `${labels.source} ${source.name}` : labels.generated;
}

/** 글 머리의 대표 그림. 자르지 않고 원본 비율대로 보여 주고, 어디서 온 그림인지 밝힌다 */
export function PostCoverFigure({ cover, labels = KO_LABELS }: { cover: PostCover; labels?: CoverLabels }) {
  return (
    <figure className="post-cover">
      <CoverImage cover={cover} alt={cover.alt} sizes={`(min-width: 1440px) 840px, (min-width: 1024px) 60vw, ${COVER_NARROW_SIZES}`} priority />
      <figcaption>
        {cover.source ? (
          <>
            {labels.source}{" "}
            <a href={cover.source.url} target="_blank" rel="noreferrer" className="text-link">
              {cover.source.name}
            </a>{" "}
            ({cover.source.license})
          </>
        ) : (
          labels.generated
        )}
        {cover.note && <span className="block">{cover.note}</span>}
      </figcaption>
    </figure>
  );
}
