import Link from "next/link";
import { CATEGORY_LABEL, type CardView } from "@/lib/card-news";
import { buildStory } from "./story";
import { StoryFigure } from "./story-figure";

/** 목록 맨 위 — 최신 카드 한 장을 "무슨 일 · 왜 중요한가 · 도판"까지 바로 보여 준다 */
export function LeadCard({ card }: { card: CardView }) {
  const slides = buildStory(card);
  const find = (key: string) => slides.find((s) => s.key === key);
  const what = find("what");
  const why = find("why");
  const figure = find("numbers")?.figure ?? what?.figure ?? find("more")?.figure;
  return (
    <article aria-labelledby="latest-title" className="cn-lead" data-figure={figure ? "" : undefined}>
      <div className="cn-lead-words">
        <p className="meta-line">
          <strong className="cn-lead-mark">최신</strong>
          <time dateTime={card.created_at}>{card.dateDot}</time>
          <span>{CATEGORY_LABEL[card.category] ?? card.category}</span>
          {card.source && <span>{card.source.name}</span>}
        </p>
        <h2 id="latest-title" className="cn-lead-title">
          <Link href={`/card-news/${card.id}`}>{card.title}</Link>
        </h2>
        {what?.text && what.text !== card.title && <p className="cn-lead-text">{what.text}</p>}
        {why?.text && (
          <p className="cn-lead-text">
            <b>왜 중요해요?</b> {why.text}
          </p>
        )}
        <p aria-hidden className="cn-lead-more">{slides.length}장으로 보기 →</p>
      </div>
      {figure && <StoryFigure figure={figure} />}
    </article>
  );
}
