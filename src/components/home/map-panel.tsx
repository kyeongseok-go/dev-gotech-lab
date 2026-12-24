import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { MapModel } from "@/lib/graph/home-model";
import { padNumber } from "@/lib/format";

const SHOWN = 6;
/** 표제란이 도판 아래로 내려가는 폭에서는 짧게 */
const SHOWN_STACKED = 4;

/** 범례 기호. 캔버스의 도형과 같다. 번호는 PointInput.mark */
export function MarkIcon({ mark }: { mark: number | "pillar" }) {
  return <span aria-hidden className="kmap-mark" data-mark={mark} />;
}

interface Props {
  model: MapModel;
  noun: string;
  more: { label: string; hrefBase: string };
  pillar: number;
  point: number;
  onStep: (by: 1 | -1) => void;
  onPoint: (index: number) => void;
}

/** 도면의 표제란 — 고른 기둥의 이름과 거기 걸린 점들 */
export function MapPanel({ model, noun, more, pillar, point, onStep, onPoint }: Props) {
  const { id, name, blurb, points } = model.pillars[pillar];
  return (
    <div className="kmap-panel" role="region" aria-label={`고른 ${noun}`}>
      <div className="flex items-center justify-between gap-4 border-b border-hairline py-2 pl-5 pr-2 md:pl-7">
        <p className="font-code text-xs tabular text-on-surface-muted">
          {noun} <span className="text-on-surface">{padNumber(pillar + 1, 2)}</span> / {padNumber(model.pillars.length, 2)}
        </p>
        <div className="flex">
          <button type="button" className="kmap-step" aria-label={`이전 ${noun}`} onClick={() => onStep(-1)}>←</button>
          <button type="button" className="kmap-step" aria-label={`다음 ${noun}`} onClick={() => onStep(1)}>→</button>
        </div>
      </div>

      <div className="px-5 pt-6 md:px-7">
        <h3 className="type-headline text-on-surface" aria-live="polite">{name}</h3>
        <p className="mt-2 type-small text-on-surface-variant">{blurb}</p>
      </div>

      <ul className="mt-5 px-5 md:px-7">
        {points.slice(0, SHOWN).map((d, i) => {
          const item = model.points[d];
          return (
            <li key={item.id} className={`border-t border-hairline ${i >= SHOWN_STACKED ? "max-lg:hidden" : ""}`}>
              <Link
                href={item.href}
                className="kmap-doc"
                data-on={d === point ? "" : undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && onPoint(d)}
                onPointerLeave={() => onPoint(-1)}
                onFocus={() => onPoint(d)}
                onBlur={() => onPoint(-1)}
              >
                <MarkIcon mark={item.mark} />
                <span className="line-clamp-2">{item.title}</span>
                {/* 실로만 이어진 점은 원래 있던 기둥을 함께 밝힌다 */}
                {item.pillars[0] !== pillar && <small className="kmap-from">{model.pillars[item.pillars[0]].name}</small>}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto border-t border-hairline px-5 md:px-7">
        <Link href={`${more.hrefBase}${encodeURIComponent(id)}`} className="kmap-more group">
          {more.label}
          <ArrowUpRight aria-hidden size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>
    </div>
  );
}
