import { useId } from "react";
import { DEFAULT_LANG, type Lang } from "@/lib/i18n/config";
import { FIGURE_TEXT } from "@/lib/i18n/figures";

interface Step {
  /** actors 의 순번. 같은 값이면 그 안에서 처리하는 단계 */
  from: number;
  to: number;
  title: string;
  body: string;
  /** 이 단계에서 오가는 데이터 */
  data?: string;
}

interface FlowStepsProps {
  title: string;
  actors: string[];
  steps: Step[];
  /** 고정 문구의 언어. 번역본 페이지가 넘긴다 */
  lang?: Lang;
}

/**
 * 누가 누구에게 무엇을 보내는지 단계별로 펼쳐 보는 흐름도.
 * 네이티브 details 라 스크립트가 없어도, 키보드로도 열린다. 추가 JS 0.
 */
export function FlowSteps({ title, actors, steps, lang = DEFAULT_LANG }: FlowStepsProps) {
  const group = useId();
  const text = FIGURE_TEXT[lang];
  const lane = 100 / actors.length;
  return (
    <figure className="my-8 border border-hairline" aria-label={title}>
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">{title}</figcaption>
      <div aria-hidden className="grid border-b border-on-surface bg-surface-container-low" style={{ gridTemplateColumns: `repeat(${actors.length}, 1fr)` }}>
        {actors.map((actor) => (
          <span key={actor} className="px-1 py-2 text-center text-[13px] font-semibold text-on-surface">{actor}</span>
        ))}
      </div>
      <ol>
        {steps.map((step, i) => {
          const left = (Math.min(step.from, step.to) + 0.5) * lane;
          const width = Math.abs(step.to - step.from) * lane;
          const inside = step.from === step.to;
          return (
            <li key={step.title} className="border-b border-hairline last:border-b-0">
              <details name={group} open={i === 0} className="flow-step">
                <summary className="cursor-pointer list-none px-4 pt-3 pb-1 hover:bg-surface-container-low [&::-webkit-details-marker]:hidden">
                  <span className="flex items-baseline gap-3">
                    <span aria-hidden className="font-code text-xs tabular text-do-primary">{String(i + 1).padStart(2, "0")}</span>
                    <span className="font-semibold text-on-surface">{step.title}</span>
                    <span className="ml-auto shrink-0 text-[13px] text-on-surface-muted">
                      {inside ? text.flowInside(actors[step.from]) : `${actors[step.from]} → ${actors[step.to]}`}
                    </span>
                  </span>
                  <span aria-hidden className="relative -mx-4 mt-1 block h-6">
                    {actors.map((actor, a) => (
                      <span key={actor} className="absolute inset-y-0 border-l border-dashed border-hairline" style={{ left: `${(a + 0.5) * lane}%` }} />
                    ))}
                    {inside ? (
                      <span className="flow-inside" style={{ left: `${left}%` }} />
                    ) : (
                      <span className="flow-arrow" data-reverse={step.from > step.to || undefined} style={{ left: `${left}%`, width: `${width}%` }}>
                        <span className="flow-dot" />
                      </span>
                    )}
                  </span>
                </summary>
                <div className="px-4 pb-4 pt-1">
                  <p className="text-[15px] leading-[1.75] text-on-surface-variant">{step.body}</p>
                  {step.data && (
                    <p className="mt-2 text-sm text-on-surface-muted">
                      <span className="font-semibold text-on-surface">{text.flowData}</span> {step.data}
                    </p>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
