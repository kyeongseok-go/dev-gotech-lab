import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ListRowProps } from "@/components/blog/list-row";
import { CoverImage, coverCredit } from "@/components/blog/post-cover";
import { padNumber } from "@/lib/format";
import { COVER_NARROW_SIZES, type PostCover } from "@/lib/post-cover";

/** 블로그 목록의 맨 위 글. 대표 그림을 크게 보여 준다. 그림이 없는 글은 ListRow 로 그린다 */
export function LeadPost({ post, cover, number, dateLabel, readingMinutes, seriesLabel }: ListRowProps & { cover: PostCover }) {
  return (
    <Link href={`/blog/${post.slug}`} className="lead-post group">
      <div className="flex min-w-0 flex-col">
        <span className="meta-line">
          <span className="text-do-primary">No.{padNumber(number)}</span>
          <time dateTime={post.date}>{dateLabel}</time>
          <span>{post.category ?? "note"}</span>
          <span>{readingMinutes} min</span>
        </span>
        {seriesLabel && <span className="mt-4 font-code text-xs text-on-surface-muted">연재 · {seriesLabel}</span>}
        <h2 className="lead-post-title">{post.title}</h2>
        {post.description && <span className="mt-5 block max-w-[54ch] type-body text-on-surface-variant">{post.description}</span>}
        <span className="mt-auto flex items-center gap-2 pt-8 font-semibold text-on-surface">
          최신 글 읽기
          <ArrowUpRight aria-hidden size={18} className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
      {/* 읽는 순서는 제목 먼저, 화면에서는 그림 먼저 (blog.css) */}
      <div className="lead-post-art">
        <div className="cover-frame" data-kind={cover.kind}>
          <CoverImage cover={cover} alt="" sizes={`(min-width: 1440px) 724px, (min-width: 768px) 56vw, ${COVER_NARROW_SIZES}`} priority />
        </div>
        <span className="mt-2 block font-code text-[11px] text-on-surface-muted">{coverCredit(cover)}</span>
      </div>
    </Link>
  );
}
