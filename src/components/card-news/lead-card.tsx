import Link from "next/link";
import { CATEGORY_LABEL, type CardView } from "@/lib/card-news";
import { CardThumb } from "./card-thumb";
import { buildStory } from "./story";
import { StoryFigure } from "./story-figure";
import { TitleText } from "./title-text";

/** 최신 카드에 미리 보여 주는 요점 수 */
const LEAD_POINTS = 3;

/** 목록 맨 위 — 최신 카드 한 장을 대표 이미지와 "무슨 일 · 요점(없으면 왜 중요한가와 도판)"까지 바로 보여 준다 */
export function LeadCard({ card }: { card: CardView }) {
  const slides = buildStory(card);
  const find = (key: string) => slides.find((s) => s.key === key);
  const what = card.points.length > 0 ? card.excerpt : find("what")?.text;
  const why = find("why");
  const points = card.points.slice(0, LEAD_POINTS);
  const figure = points.length > 0 ? undefined : find("numbers")?.figure ?? find("what")?.figure ?? find("more")?.figure;
  return (
    <article aria-labelledby="latest-title" className="cn-lead">
      <div className="cn-lead-head">
        <p className="meta-line">
          <strong className="cn-lead-mark">최신</strong>
          <time dateTime={card.created_at}>{card.dateDot}</time>
          <span>{CATEGORY_LABEL[card.category] ?? card.category}</span>
          {card.source && <span>{card.source.name}</span>}
        </p>
        <h2 id="latest-title" className="cn-lead-title">
          <Link href={`/card-news/${card.id}`}><TitleText>{card.title}</TitleText></Link>
        </h2>
      </div>
      <CardThumb card={card} size="lead" />
      <div className="cn-lead-body">
        {what && what !== card.title && <p className="cn-lead-text">{what}</p>}
        {points.length > 0 && (
          <ul className="cn-lead-points">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
        {points.length === 0 && why?.text && (
          <p className="cn-lead-text">
            <b>왜 중요해요?</b> {why.text}
          </p>
        )}
        {figure && <StoryFigure figure={figure} />}
        <p aria-hidden className="cn-lead-more">{points.length > 0 ? `요점 ${card.points.length}가지와 원문 보기` : `${slides.length}장으로 보기`} →</p>
      </div>
    </article>
  );
}
