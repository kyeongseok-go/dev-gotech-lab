import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { PostRowData } from "@/components/blog/post-row";
import { padNumber } from "@/lib/format";

interface LeadPostProps {
  post: PostRowData;
  number: number;
  dateLabel: string;
  readingMinutes: number;
  seriesLabel?: string | null;
}

/**
 * 블로그 목록의 맨 위 글. 대표 이미지에서 글마다 다른 오른쪽 그림판만 잘라 크게 보여 준다
 * (왼쪽 제목 글자는 바로 옆의 진짜 제목과 겹치므로 가린다 — 자르는 비율은 blog.css).
 */
export function LeadPost({ post, number, dateLabel, readingMinutes, seriesLabel }: LeadPostProps) {
  return (
    <Link href={`/blog/${post.slug}`} className="lead-post group">
      <span className="lead-post-art">
        <Image src={`/images/og/${post.slug}.jpg`} alt="" width={1200} height={675} priority sizes="(min-width: 768px) 1050px, 262vw" />
      </span>
      <span className="flex min-w-0 flex-col">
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
      </span>
    </Link>
  );
}
