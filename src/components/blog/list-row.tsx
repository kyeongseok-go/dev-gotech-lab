import Link from "next/link";
import { CoverImage } from "@/components/blog/post-cover";
import type { PostRowData } from "@/components/blog/post-row";
import { padNumber } from "@/lib/format";
import type { PostCover } from "@/lib/post-cover";

export interface ListPost extends PostRowData {
  cover?: PostCover;
}

export interface ListRowProps {
  post: ListPost;
  /** 목차 번호 (예: 17 → "017") */
  number: number;
  dateLabel: string;
  readingMinutes: number;
  /** 연재 배지 (예: "Karpathy LLM Wiki 연재 2/5") */
  seriesLabel?: string | null;
  /** 글 주소. 적지 않으면 한국어 글(/blog/…) */
  href?: string;
}

/** 블로그 목록 한 줄. 왼쪽 정보 · 가운데 제목과 요약 · 오른쪽 작은 그림 (자리 배치는 blog.css) */
export function ListRow({ post, number, dateLabel, readingMinutes, seriesLabel, href = `/blog/${post.slug}` }: ListRowProps) {
  return (
    <Link href={href} className="list-row">
      <span className="list-row-meta">
        <span className="text-do-primary">No.{padNumber(number)}</span>
        <time dateTime={post.date}>{dateLabel}</time>
        <span className="uppercase">{post.category ?? "note"}</span>
        <span>{readingMinutes} min</span>
      </span>
      <div className="list-row-head">
        {seriesLabel && (
          <p className="mb-2 flex items-center gap-1.5 font-code text-[11px] font-bold tracking-[0.04em] text-on-surface-muted">
            <span aria-hidden className="inline-block size-1.5 flex-none bg-do-primary" />
            연재 · {seriesLabel}
          </p>
        )}
        <h2 className="list-row-title type-title">{post.title}</h2>
      </div>
      {post.description && <p className="list-row-desc type-small text-on-surface-variant line-clamp-2">{post.description}</p>}
      {post.cover && (
        <span className="list-row-thumb cover-frame" data-kind={post.cover.kind}>
          <CoverImage cover={post.cover} alt="" sizes="(min-width: 1024px) 224px, (min-width: 768px) 176px, min(28vw, 176px)" />
        </span>
      )}
    </Link>
  );
}
