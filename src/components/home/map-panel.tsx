import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { HomeModel, ModelDoc } from "@/lib/graph/home-model";
import { padNumber } from "@/lib/format";

const SHOWN = 6;
/** 표제란이 도판 아래로 내려가는 폭에서는 짧게 */
const SHOWN_STACKED = 4;

export function KindMark({ kind }: { kind: ModelDoc["kind"] | "topic" }) {
  return <span aria-hidden className="kmap-mark" data-kind={kind} />;
}

interface Props {
  model: HomeModel;
  topic: number;
  doc: number;
  onStep: (by: 1 | -1) => void;
  onDoc: (index: number) => void;
}

/** 도면의 표제란 — 고른 주제의 이름과 거기 걸린 기록 */
export function MapPanel({ model, topic, doc, onStep, onDoc }: Props) {
  const { id, label, blurb, docs } = model.topics[topic];
  return (
    <div className="kmap-panel" role="region" aria-label="고른 주제">
      <div className="flex items-center justify-between gap-4 border-b border-hairline py-2 pl-5 pr-2 md:pl-7">
        <p className="font-code text-xs tabular text-on-surface-muted">
          주제 <span className="text-on-surface">{padNumber(topic + 1, 2)}</span> / {padNumber(model.topics.length, 2)}
        </p>
        <div className="flex">
          <button type="button" className="kmap-step" aria-label="이전 주제" onClick={() => onStep(-1)}>←</button>
          <button type="button" className="kmap-step" aria-label="다음 주제" onClick={() => onStep(1)}>→</button>
        </div>
      </div>

      <div className="px-5 pt-6 md:px-7">
        <h3 className="type-headline text-on-surface" aria-live="polite">{label}</h3>
        <p className="mt-2 type-small text-on-surface-variant">{blurb}</p>
      </div>

      <ul className="mt-5 px-5 md:px-7">
        {docs.slice(0, SHOWN).map((d, i) => {
          const item = model.docs[d];
          return (
            <li key={item.href} className={`border-t border-hairline ${i >= SHOWN_STACKED ? "max-lg:hidden" : ""}`}>
              <Link
                href={item.href}
                className="kmap-doc"
                data-on={d === doc ? "" : undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && onDoc(d)}
                onPointerLeave={() => onDoc(-1)}
                onFocus={() => onDoc(d)}
                onBlur={() => onDoc(-1)}
              >
                <KindMark kind={item.kind} />
                <span className="line-clamp-2">{item.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto border-t border-hairline px-5 md:px-7">
        <Link href={`/graph?node=${encodeURIComponent(id)}`} className="kmap-more group">
          기록 {docs.length}개와 카드뉴스를 그래프에서 보기
          <ArrowUpRight aria-hidden size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>
    </div>
  );
}
