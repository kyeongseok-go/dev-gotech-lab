import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fieldsOfPost } from "@/lib/ai-map/post-links";
import { fieldHref, fieldTitle } from "@/lib/ai-map/view";
import { cn } from "@/lib/utils";

/** 글이 다룬 분야의 도구 지도로 가는 한 줄. 이은 분야가 없으면 아무것도 그리지 않는다 */
export function MapFields({ slug, className }: { slug: string; className?: string }) {
  const fields = fieldsOfPost(slug);
  if (fields.length === 0) return null;
  return (
    <nav aria-label="AI 도구 지도" className={cn("flex flex-wrap items-center gap-x-6 type-small", className)}>
      <p className="w-full text-on-surface-variant sm:w-auto">도구를 고르는 중이라면</p>
      {fields.map((field) => (
        <Link key={field.id} href={fieldHref(field.id)} prefetch={false} className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-on-surface transition-colors hover:text-do-primary">
          {fieldTitle(field)} <ArrowRight aria-hidden size={14} className="shrink-0 text-do-primary transition-transform group-hover:translate-x-0.5" />
        </Link>
      ))}
    </nav>
  );
}
