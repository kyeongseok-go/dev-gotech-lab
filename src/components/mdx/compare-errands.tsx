import { type Errand, ERRANDS, SERVICE_ORDER, SERVICES, type Way, WAY_NAMES } from "@/lib/compare";
import { PickLab, Proofs } from "./compare-parts";

/** 길의 모양. 왼쪽 점이 서비스, 오른쪽 칸이 맡긴 일이다 */
const WAY_PICTURES: Record<Way, React.ReactNode> = {
  link: <><path d="M16 17h52M16 23h52" className="ink-line" /><path d="M72 13l7 7-7 7" className="mark-line" /></>,
  browser: <><path d="M14 20h12M62 20h14" className="ink-line" strokeDasharray="3 4" /><rect x="27" y="7" width="34" height="26" className="ink-line frame-paper" /><path d="M27 13h34" className="ink-line" /><path d="M42 17l10 5-4 1.5 2 5-2.5 1-2-5-3 3z" className="mark-fill" /></>,
  call: <><path d="M16 20q5-9 10 0t10 0 10 0 10 0 10 0 10 0" className="mark-line" /></>,
  half: <><path d="M14 20h32" className="ink-line" strokeDasharray="3 4" /><path d="M49 14l10 12M59 14L49 26" className="mark-line" /></>,
  shut: <><path d="M14 20h10" className="ink-line" strokeDasharray="3 4" /><path d="M25 14l10 12M35 14L25 26" className="mark-line" /></>,
  none: <path d="M14 20h12M26 14v12" className="ink-line" />,
  unknown: <text x="46" y="26" textAnchor="middle" className="stage-text">?</text>,
};

function WayPicture({ way }: { way: Way }) {
  return (
    <svg viewBox="0 0 96 40" aria-hidden className="cmp-way">
      <circle cx="8" cy="20" r="5" className="ink-fill" />
      {WAY_PICTURES[way]}
      <rect x="82" y="13" width="12" height="14" className="ink-line" />
    </svg>
  );
}

function ErrandPanel({ errand: { routes, first, why } }: { errand: Errand }) {
  return (
    <div className="cmp-enter">
      <ul>
        {SERVICE_ORDER.map((service) => {
          const { way, proofs, text } = routes[service];
          return (
            <li key={service} className="cmp-route">
              <WayPicture way={way} />
              <div className="min-w-0">
                <p className="cmp-route-head">
                  <strong className="text-lg text-on-surface">{SERVICES[service]}</strong>
                  <span>{WAY_NAMES[way]}</span>
                  <Proofs proofs={proofs} />
                </p>
                <p className="text-[15px] leading-relaxed text-on-surface-variant">{text}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="cmp-first">
        <p>먼저 시도해 볼 것 <strong>{first}</strong></p>
        <p>{why}</p>
      </div>
    </div>
  );
}

/** 맡길 일을 고르면 세 서비스가 그 일까지 가는 길과 근거를 나란히 보여 준다 */
export function CompareErrands() {
  return (
    <PickLab
      label="맡길 일에 따라 먼저 시도해 볼 서비스 찾기" title="무슨 일을 맡길래요?" legend="맡길 일 고르기"
      group="compare-errand" picks="rows" options={ERRANDS.map(({ name }) => name)}
      says={ERRANDS.map(({ name, first }) => `${name}: 먼저 시도해 볼 것은 ${first}`)}
      foot="'써 봄'은 제가 쓰면서 느낀 것, '회사 설명'은 공식 문서, '보도'는 기사예요. 2026년 12월 23일에 확인했고, 순위를 매긴 것이 아니에요."
    >
      {ERRANDS.map((errand) => <ErrandPanel key={errand.name} errand={errand} />)}
    </PickLab>
  );
}
