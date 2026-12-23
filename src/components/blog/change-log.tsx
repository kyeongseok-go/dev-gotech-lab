import { formatDateDot } from "@/lib/format";

/** 머리줄의 고친 날짜. 누르면 고친 기록으로 간다 */
export function UpdatedLink({ date }: { date: string }) {
  return (
    <a href="#changes" className="underline underline-offset-4 hover:text-on-surface">
      고침 <time dateTime={date}>{formatDateDot(date)}</time>
    </a>
  );
}

/** 발행 뒤 무엇을 고쳤는지 (최신순). 고친 적이 없으면 그리지 않는다 */
export function ChangeLog({ changes }: { changes: readonly { date: string; note: string }[] }) {
  if (changes.length === 0) return null;
  const newestFirst = [...changes].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section id="changes" aria-labelledby="changes-title" className="mt-16 max-w-[44rem] scroll-mt-28 border-t border-on-surface pt-4">
      <h2 id="changes-title" className="type-label text-on-surface">고친 기록</h2>
      <ol className="mt-4 border-b border-hairline">
        {newestFirst.map((c) => (
          <li key={`${c.date}-${c.note}`} className="grid gap-x-6 gap-y-1 border-t border-hairline py-3 sm:grid-cols-[7rem_1fr] sm:items-baseline">
            <time dateTime={c.date} className="font-code text-xs text-on-surface-muted tabular">{formatDateDot(c.date)}</time>
            <span className="type-small text-on-surface-variant">{c.note}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
