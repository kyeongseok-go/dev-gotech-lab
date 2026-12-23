import Link from "next/link";
import type { Blog } from "@/.velite";
import { formatDateDot, padNumber } from "@/lib/format";

/** 본문에서 이 글을 가리키는 글 목록. 없으면 아무것도 그리지 않는다 */
export function Backlinks({ posts }: { posts: readonly Blog[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="backlinks-title" className="mt-20">
      <div className="lab-head mb-6">
        <span className="lab-index">§B</span>
        <h2 id="backlinks-title" className="type-label text-on-surface">이 글을 언급한 글</h2>
        <span className="font-code text-xs text-on-surface-muted tabular">{padNumber(posts.length, 2)}</span>
      </div>
      <ul className="border-b border-hairline">
        {posts.map((p) => (
          <li key={p.slug} className="border-t border-hairline">
            <Link
              href={`/blog/${p.slug}`}
              className="group grid gap-x-6 gap-y-1 py-4 transition-colors hover:bg-surface-container-low sm:grid-cols-[7rem_1fr] sm:items-baseline sm:pl-3"
            >
              <time dateTime={p.date} className="font-code text-xs text-on-surface-muted tabular">{formatDateDot(p.date)}</time>
              <span className="font-semibold leading-snug text-on-surface transition-colors group-hover:text-do-primary">{p.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
