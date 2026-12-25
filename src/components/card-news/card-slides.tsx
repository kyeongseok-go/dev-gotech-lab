import type { CSSProperties, ReactNode } from "react";
import { CATEGORY_LABEL, SOURCE_KIND_LABEL, type CardView } from "@/lib/card-news";
import { CardThumb } from "./card-thumb";
import { SlideRail } from "./slide-rail";
import { buildStory, type StorySlide } from "./story";
import { StoryFigure } from "./story-figure";
import { TitleText } from "./title-text";

/* ── 표지 (홈 미리보기) ─────────────────────────────────── */

/** 표지 고정 색 — 화면 테마와 무관하게 카본 노트로 보인다 */
const COVER = {
  bg: "#0F0F0D",
  ink: "#EEECE4",
  muted: "#A3A095",
  rule: "rgba(238,236,228,0.28)",
  grid: "rgba(238,236,228,0.05)",
  mark: "oklch(0.74 0.165 38)",
};

function headlineSize(text: string): string {
  // 글자 수에 따라 컨테이너 폭(cqi) 기준으로 줄인다 — 어떤 폭에서도 5줄 안쪽
  const n = text.length;
  if (n <= 24) return "clamp(1.5rem, 11.5cqi, 4rem)";
  if (n <= 48) return "clamp(1.25rem, 9.2cqi, 3.125rem)";
  if (n <= 80) return "clamp(1.125rem, 7.6cqi, 2.625rem)";
  return "clamp(1rem, 6.4cqi, 2.125rem)";
}

/** 표지 한 장만 (홈 미리보기 등) */
export function CardCover({ card }: { card: CardView }) {
  const style: CSSProperties = {
    containerType: "inline-size",
    background: COVER.bg,
    color: COVER.ink,
    backgroundImage: `linear-gradient(${COVER.grid} 1px, transparent 1px), linear-gradient(90deg, ${COVER.grid} 1px, transparent 1px)`,
    backgroundSize: "8.333% 8.333%",
    // 다크 화면 바탕과 섞이지 않도록 분필색 1px 테두리
    boxShadow: "inset 0 0 0 1px rgba(238,236,228,0.18)",
  };
  const small = "font-code text-[clamp(0.625rem,2.6cqi,0.8125rem)]";
  return (
    <div className="relative flex aspect-square w-full flex-col overflow-hidden p-[7%]" style={style}>
      <div className={`flex items-start justify-between gap-3 border-b pb-[3%] uppercase tracking-[0.1em] ${small}`} style={{ borderColor: COVER.rule }}>
        <span className="inline-flex items-center gap-[0.5em]">
          <span aria-hidden className="inline-block size-[0.7em]" style={{ background: COVER.mark }} />
          {CATEGORY_LABEL[card.category] ?? card.category}
        </span>
        <span className="tabular" style={{ color: COVER.muted }}>{card.serial}</span>
      </div>
      <div className="my-auto min-h-0 py-[5%]">
        <h3 className="line-clamp-5 font-bold leading-[1.12] tracking-[-0.035em]" style={{ fontSize: headlineSize(card.title) }}>
          <TitleText>{card.title}</TitleText>
        </h3>
      </div>
      <div className={`flex items-end justify-between gap-3 tracking-[0.04em] ${small}`}>
        <span className="inline-flex max-w-[75%] items-center gap-1.5 px-[0.6em] py-[0.3em]" style={{ boxShadow: `inset 0 0 0 1px ${COVER.rule}` }}>
          <span className="truncate">{card.source ? card.source.name : "GoTechy"}</span>
          {card.source && (
            <span className="hidden @[18rem]:inline" style={{ color: COVER.muted }}>
              · {SOURCE_KIND_LABEL[card.source.kind]}
            </span>
          )}
        </span>
        <span className="tabular" style={{ color: COVER.muted }}>{buildStory(card).length}장</span>
      </div>
    </div>
  );
}

/* ── 상세 슬라이드 ──────────────────────────────────────── */

/** 도판 없이 글만 있는 장에서, 이보다 짧은 답은 크게 보여 준다 */
const BIG_ANSWER_MAX = 120;

const isBigAnswer = ({ figure, text, points }: StorySlide) =>
  !figure && [text ?? "", ...(points ?? [])].join("").length <= BIG_ANSWER_MAX;

/** 첫 장에 도판이 없으면 그 자리에 대표 이미지를 둔다. 좁은 화면에서는 답을 밀어내므로 숨긴다(CSS). 요점이 있는 카드는 위의 요점 칸에 이미 있다 */
const showsImage = (slide: StorySlide, card: CardView) =>
  slide.key === "what" && !slide.figure && !!card.image_url && card.points.length === 0;

function SlideBody({ slide, card }: { slide: StorySlide; card: CardView }) {
  return (
    <>
      <div className="cn-slide-words">
        <h3 className="cn-question">{slide.question}</h3>
        {slide.text && <p className="cn-answer">{slide.text}</p>}
        {slide.points && (
          <ul className="cn-points">
            {slide.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
        {slide.note && <p className="cn-note">{slide.note}</p>}
      </div>
      {slide.figure && <StoryFigure figure={slide.figure} />}
      {showsImage(slide, card) && <CardThumb card={card} size="slide" />}
    </>
  );
}

/** 한 장에 질문 하나와 도판 하나. action 은 목차 아래(좁은 화면은 넘김 버튼 아래)에 놓인다 */
export function CardSlides({ card, action }: { card: CardView; action?: ReactNode }) {
  const slides = buildStory(card);
  return (
    <section aria-labelledby="slides-title">
      <h2 id="slides-title" className="sr-only">
        카드 슬라이드 {slides.length}장
      </h2>
      <SlideRail titles={slides.map((s) => s.question)} label="카드 슬라이드 — 좌우로 넘겨 보기" action={action}>
        {slides.map((slide, i) => (
          <li
            key={slide.key}
            data-slide={slide.key}
            data-figure={slide.figure ? "" : undefined}
            data-image={showsImage(slide, card) ? "" : undefined}
            data-big={isBigAnswer(slide) ? "" : undefined}
            className="cn-slide"
            aria-label={`${i + 1}/${slides.length} ${slide.question}`}
          >
            <SlideBody slide={slide} card={card} />
          </li>
        ))}
      </SlideRail>
    </section>
  );
}
