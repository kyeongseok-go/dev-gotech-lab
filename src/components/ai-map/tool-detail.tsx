"use client";

import Link from "next/link";
import { useEffect, useState, type RefObject } from "react";
import { ArrowLeft } from "lucide-react";
import { loadDetail, type FieldDetail } from "@/lib/ai-map/detail";
import { KIND_NAME, toolHref, type ToolBrief } from "@/lib/ai-map/view";
import { LimitBadges, ToolFacts } from "./tool-facts";

interface Props {
  tool: ToolBrief;
  /** 돌아갈 고르는 법의 분야 이름 */
  backTo: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onBack: () => void;
}

type Loaded = { field: string; detail: FieldDetail | null };

/** 지도에서 고른 도구. 이름과 한 줄 설명은 바로 보이고, 나머지는 분야별 JSON 이 오면 채운다 */
export function ToolDetail({ tool, backTo, headingRef, onBack }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const { field, id } = tool;
  useEffect(() => {
    let isGone = false;
    loadDetail(field).then(
      (detail) => !isGone && setLoaded({ field, detail }),
      (error: unknown) => {
        console.warn("도구 설명을 불러오지 못했습니다.", error);
        if (!isGone) setLoaded({ field, detail: null });
      },
    );
    return () => {
      isGone = true;
    };
  }, [field, id]);
  const now = loaded?.field === field ? loaded : null;
  const full = now?.detail?.tools.find((t) => t.id === id);

  return (
    <section aria-label="도구 설명" className="aimap-side aimap-detail">
      <button type="button" className="aimap-back" onClick={onBack}>
        <ArrowLeft aria-hidden size={16} /> {backTo} 고르는 법
      </button>
      <div className="aimap-side-body">
        <h2 ref={headingRef} tabIndex={-1} className="type-headline text-on-surface">{tool.name}</h2>
        <p className="mt-2 font-code text-xs text-on-surface-muted">{KIND_NAME[tool.kind]} · {tool.maker}</p>
        <p className="mt-4 text-on-surface-variant">{tool.line}</p>
        {tool.limits.length > 0 && <p className="mt-3 flex gap-2"><LimitBadges limits={tool.limits} /></p>}
        {full && now?.detail && <ToolFacts tool={full} posts={now.detail.posts} />}
        {!now && <p role="status" className="aimap-wait">자세한 설명을 불러오고 있어요.</p>}
        {now && !full && <p role="alert" className="aimap-wait">자세한 설명을 불러오지 못했어요. 아래 분야 페이지에서 같은 내용을 볼 수 있어요.</p>}
      </div>
      <Link href={toolHref(field, id)} prefetch={false} className="kmap-more aimap-more">분야 페이지에서 보기</Link>
    </section>
  );
}
