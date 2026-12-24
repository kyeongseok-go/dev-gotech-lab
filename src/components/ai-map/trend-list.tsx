"use client";

import Link from "next/link";
import { useState } from "react";
import { CHART, chartPaths, paceText, spanText, type TrendItem } from "@/lib/ai-map/trends";

/** 좁은 화면에서 처음 보여 줄 수. trends.css 의 nth-child 와 같은 값 */
const FOLD_AT = 6;
const NAME_CLASS = "trend-link";

interface Props {
  name: string;
  items: readonly TrendItem[];
  months: readonly string[];
}

/**
 * 좁은 화면에서만 접는다. 넓은 화면과 자바스크립트가 없는 화면에서는 CSS 가 모두 보여 준다.
 * 줄까지 클라이언트 경계 안에 두어, 그림 좌표와 마크업이 페이지에 두 번 실리지 않는다
 */
export function TrendList({ name, items, months }: Props) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <ul aria-label={name} className="trend-list" data-open={isOpen ? "" : undefined}>
        {items.map((t) => <TrendRow key={t.id} item={t} months={months} />)}
      </ul>
      {!isOpen && items.length > FOLD_AT && (
        <button type="button" className="trend-more" onClick={() => setOpen(true)}>{name} {items.length - FOLD_AT}개 더 보기</button>
      )}
    </>
  );
}

function TrendRow({ item, months }: { item: TrendItem; months: readonly string[] }) {
  const { bars, hot, life } = chartPaths(item, months);
  return (
    <li id={`trend-${item.id}`} className="trend">
      <div className="trend-name">
        {item.isOutside
          ? <a href={item.href} target="_blank" rel="noopener noreferrer" className={NAME_CLASS}>{item.name}</a>
          : <Link href={item.href} prefetch={false} className={NAME_CLASS}>{item.name}</Link>}
        {item.notice && <span className="aimap-limit">{item.notice}</span>}
        <p>{item.what}</p>
      </div>
      <div className="trend-when">
        <svg aria-hidden viewBox={`0 0 ${months.length * CHART.step} ${CHART.height}`} preserveAspectRatio="none">
          <path className="t-life" d={life} />
          <path className="t-bar" d={bars} />
          <path className="t-hot" d={hot} />
        </svg>
        <p>
          <b>{spanText(item.burst)}.</b>{" "}
          <span className="whitespace-nowrap">{item.opened.replace("-", ".")} 공개.</span> <span>{paceText(item.pace)}.</span>
          {item.burst?.check === "widened" && <span> 두 자료가 조금 달라 넓게 적었어요.</span>}
          {item.countNote && <span> {item.countNote}</span>}
        </p>
      </div>
    </li>
  );
}
