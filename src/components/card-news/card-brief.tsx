import { ArrowUpRight } from "lucide-react";
import { LOGO_NOTICE, SOURCE_KIND_LABEL, type CardView } from "@/lib/card-news";
import { CardThumb } from "./card-thumb";

/** 원문으로 가는 버튼. 요점 칸과 슬라이드 옆에서 함께 쓴다 */
export function SourceButton({ card }: { card: CardView }) {
  if (!card.external_link) return null;
  return (
    <a href={card.external_link} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex h-12 w-full px-5 text-[15px]">
      {card.source?.isMediaLink ? "원문 미디어 열기" : "원문 보기"}
      <span className="truncate font-code text-xs font-normal opacity-80">{card.source?.host}</span>
      <ArrowUpRight aria-hidden size={16} className="btn-arrow flex-none" />
    </a>
  );
}

/** 각주 — 어디서 온 내용이고 저작권이 누구에게 있는지 */
export function SourceNote({ card, isLinked }: { card: CardView; isLinked: boolean }) {
  if (!card.source) return null;
  return (
    <ol className="footnotes" aria-label="각주">
      <li id="fn-1">
        <span>1</span>
        <span>
          {card.source.name} — <span className="font-code">{card.source.host}</span>.{" "}
          {card.source.isMediaLink
            ? "기사 본문이 아니라 Reddit 에 올라온 이미지·영상 파일 링크입니다."
            : card.points.length > 0
              ? "AI가 원문을 읽고 우리말로 새로 쓴 뒤 원문과 한 번 더 대조한 글입니다. 원문의 저작권은 원저작자에게 있습니다."
              : "위 문장은 원문을 짧게 줄이거나 옮긴 것이며 원문의 저작권은 원저작자에게 있습니다."}{" "}
          {isLinked && <a href="#fn-ref-1" className="text-link font-normal" aria-label="본문으로 돌아가기">↩</a>}
        </span>
      </li>
    </ol>
  );
}

/** 원문 카드 — 그림, 매체, 원문 제목, 원문으로 가는 버튼을 한 덩어리로 묶는다 */
function OriginalBox({ card }: { card: CardView }) {
  const original = card.original_title ?? card.title;
  return (
    <aside aria-label="원문" className="cn-original">
      <CardThumb card={card} size="slide" />
      {card.source && (
        <div className="cn-original-words">
          <p className="cn-original-media">
            {card.source.name}
            <span>{SOURCE_KIND_LABEL[card.source.kind]}</span>
          </p>
          <p className="cn-original-title" lang={/[가-힣]/.test(original) ? undefined : "en"}>{original}</p>
        </div>
      )}
      <div className="cn-original-go">
        <SourceButton card={card} />
        {card.cover?.logo && (
          <p className="cn-legal">
            {card.cover.logo.credit && <span>{card.cover.logo.credit}. </span>}
            {LOGO_NOTICE}
          </p>
        )}
      </div>
    </aside>
  );
}

/** 상세 맨 위 — 무슨 일인지 한 단락, 요점 3~5개, 원문 */
export function CardBrief({ card }: { card: CardView }) {
  return (
    <div className="cn-brief">
      <section aria-labelledby="points-title">
        <div className="lab-head">
          <span className="lab-index">§A</span>
          <h2 id="points-title" className="type-label text-on-surface">요점 {card.points.length}가지</h2>
          <span className="font-code text-xs text-on-surface-muted">원문을 읽고 우리말로 정리</span>
        </div>
        {card.body && (
          <p className="cn-brief-lead">
            {card.body}
            {card.source && <a href="#fn-1" id="fn-ref-1" className="fn-ref" aria-label="각주 1: 출처">1</a>}
          </p>
        )}
        <ol className="cn-brief-points">
          {card.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ol>
        <SourceNote card={card} isLinked={!!card.body} />
      </section>
      <OriginalBox card={card} />
    </div>
  );
}
