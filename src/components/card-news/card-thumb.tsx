"use client";

import { useState } from "react";
import Image from "next/image";
import { CATEGORY_LABEL, type GalleryCard } from "@/lib/card-news";

/**
 * 화면에 놓이는 폭(CSS px). 이 폭의 1배·2배 두 크기만 만들어 쓰므로,
 * 이미지 변환 수가 "카드 수 × 크기 수"에 묶인다(Cloudflare 무료 한도: 한 달 5,000가지).
 */
const SIZE = { row: 128, lead: 416, slide: 416 } as const;

/** 줄인 그림 → 원본 파일 → 글자 칸 */
type Stage = "resized" | "original" | "none";
const NEXT_STAGE: Record<Stage, Stage> = { resized: "original", original: "none", none: "none" };

interface CardThumbProps {
  card: Pick<GalleryCard, "image_url" | "image_alt" | "title" | "category" | "serial">;
  size: keyof typeof SIZE;
}

/**
 * 카드 대표 이미지 — 화면에서 이미지를 쓰는 곳은 모두 이 컴포넌트를 거친다.
 * 그림은 매일 파이프라인(scripts/card-news-pipeline/lib/cardart)과 scripts/card-images 가 만든다. 그림 속 글자는 옆에 나오는 제목을 줄인 것이다.
 */
export function CardThumb({ card, size }: CardThumbProps) {
  const [stage, setStage] = useState<Stage>("resized");
  const isLead = size === "lead";

  if (!card.image_url || stage === "none") {
    return (
      <span aria-hidden className="cn-thumb lab-grid" data-size={size} data-empty>
        <b>{CATEGORY_LABEL[card.category] ?? card.category}</b>
        <span>{card.serial}</span>
      </span>
    );
  }
  return (
    <span className="cn-thumb" data-size={size}>
      <Image
        src={card.image_url}
        alt={`${card.title} — ${card.image_alt}`}
        width={SIZE[size]}
        height={SIZE[size]}
        loading={isLead ? "eager" : "lazy"}
        fetchPriority={isLead ? "high" : undefined}
        unoptimized={stage === "original"}
        onError={() => setStage((now) => NEXT_STAGE[now])}
      />
    </span>
  );
}
