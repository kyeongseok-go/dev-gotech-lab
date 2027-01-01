import type { ReactNode } from "react";
import { Info, TriangleAlert, Lightbulb } from "lucide-react";
import { DEFAULT_LANG, type Lang } from "@/lib/i18n/config";
import { FIGURE_TEXT } from "@/lib/i18n/figures";

/** 의미 색은 왼쪽 선 + 아이콘 + 텍스트 라벨로 함께 전달 */
const variants = {
  info: { Icon: Info, rule: "border-accent-cyan", ink: "text-accent-cyan" },
  warning: { Icon: TriangleAlert, rule: "border-accent-amber", ink: "text-accent-amber" },
  tip: { Icon: Lightbulb, rule: "border-accent-green", ink: "text-accent-green" },
} as const;

interface CalloutProps {
  type?: keyof typeof variants;
  children: ReactNode;
  /** 라벨의 언어. 번역본 페이지가 넘긴다 */
  lang?: Lang;
}

export function Callout({ type = "info", children, lang = DEFAULT_LANG }: CalloutProps) {
  const kind = type in variants ? type : "info";
  const { Icon, rule, ink } = variants[kind];
  const label = FIGURE_TEXT[lang].callout[kind];
  return (
    <aside className={`my-6 border-l-2 ${rule} bg-surface-container-low px-5 py-4`}>
      <p className={`mb-2 flex items-center gap-1.5 font-code text-xs font-bold uppercase tracking-[0.1em] ${ink}`}>
        <Icon aria-hidden size={14} />
        {label}
      </p>
      <div className="min-w-0 text-on-surface-variant [&>p]:mb-0 [&>p+p]:mt-3">{children}</div>
    </aside>
  );
}
