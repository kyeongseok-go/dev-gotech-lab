import { SERVICE_ORDER, SERVICES, type Stage, STAGES, type Stop, STOP_NAMES } from "@/lib/compare";
import { PickLab } from "./compare-parts";

const MARKS: Record<Stop, React.ReactNode> = {
  go: <path d="M9 13h16M19 7l6 6-6 6" className="ink-line" />,
  maybe: <><path d="M17 3l10 10-10 10L7 13z" className="ink-line" /><path d="M17 8v6M17 17v1.5" className="mark-line" /></>,
  ask: <><rect x="7" y="3" width="20" height="20" className="mark-fill" /><path d="M13 8v10M21 8v10" className="stage-on-mark-line" /></>,
  you: <><circle cx="17" cy="8" r="5" className="ink-fill" /><path d="M7 24c0-13 20-13 20 0z" className="ink-fill" /></>,
};

function StagePanel({ stage: { stops, note }, index }: { stage: Stage; index: number }) {
  return (
    <div className="cmp-enter">
      <ul>
        {SERVICE_ORDER.map((service) => {
          const { stop, text } = stops[service];
          return (
            <li key={service} className="cmp-lane">
              <strong className="text-lg text-on-surface">{SERVICES[service]}</strong>
              {/* 네 단계의 표시를 늘 함께 보여 주고 지금 단계만 진하게 한다 */}
              <svg viewBox="0 0 152 28" aria-hidden className="cmp-track">
                <path d="M4 13h144" className="ink-line cmp-faint" />
                {STAGES.map((each, i) => (
                  <g key={each.name} transform={`translate(${i * 38 + 2} 0)`} className="cmp-mark" data-now={i === index || undefined}>
                    <rect x="3" y="0" width="28" height="26" className="frame-paper" />
                    {MARKS[each.stops[service].stop]}
                  </g>
                ))}
              </svg>
              <p className="cmp-lane-text"><strong>{STOP_NAMES[stop]}</strong> {text}</p>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface">{note}</p>
    </div>
  );
}

/** 찾기에서 결제까지, 단계마다 누가 멈추고 묻는지 견준다 */
export function CompareStops() {
  return (
    <PickLab
      label="세 서비스가 멈추고 묻는 자리" title="어디에서 나에게 물을까요? 단계를 눌러 보세요" legend="단계 고르기"
      group="compare-stage" picks="stops" options={STAGES.map(({ name }) => name)}
      says={STAGES.map(({ name, stops }) => `${name}: ${SERVICE_ORDER.map((service) => `${SERVICES[service]} ${STOP_NAMES[stops[service].stop]}`).join(", ")}`)}
      foot="세 회사의 도움말에 적힌 규칙이고, 체험기에서 옮긴 것은 매체 이름을 적었어요. 실제 앱이 늘 이대로 멈추는지는 시험하지 않았어요."
    >
      {STAGES.map((stage, i) => <StagePanel key={stage.name} stage={stage} index={i} />)}
    </PickLab>
  );
}
