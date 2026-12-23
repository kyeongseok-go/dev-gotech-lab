import { between, bridgeOf, type Land, LAND_ORDER, LANDS, REACHES, reachedBy, type Service, SERVICE_ORDER, SERVICES, standOf, SURFACE, THICKNESS, type Way, WAY_NAMES } from "@/lib/compare";
import { PickLab, Proofs } from "./compare-parts";

type Point = { x: number; y: number };

const lineOf = (a: Point, b: Point) => `M${a.x} ${a.y}L${b.x} ${b.y}`;

function Cross({ at }: { at: Point }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <circle r="10" className="frame-paper" />
      <path d="M-6 -6L6 6M6 -6L-6 6" className="cmp-cross" />
    </g>
  );
}

/** 서비스에서 남의 땅으로 놓인 다리 */
function Bridge({ way, start, end }: { way: Way; start: Point; end: Point }) {
  const middle = between(start, end, 0.5);
  if (way === "none") return null;
  if (way === "link") return <path d={lineOf(start, end)} className="cmp-bridge" />;
  if (way === "browser") return <path d={lineOf(start, end)} className="ink-line cmp-dash" />;
  if (way === "call") {
    return (
      <g>
        <path d={lineOf(start, end)} className="mark-line" strokeDasharray="1.5 6" strokeLinecap="round" />
        <g transform={`translate(${middle.x} ${middle.y})`}>
          <circle r="12" className="ink-line frame-paper" />
          <path d="M-6 -5c0 7 5 11 11 11l1.5-3.5-4-2-1.5 1.5c-2-1-3-2-4-4l1.5-1.5-2-4z" className="mark-fill" />
        </g>
      </g>
    );
  }
  if (way === "unknown") {
    return (
      <g>
        <path d={lineOf(start, end)} className="ink-line cmp-faint" />
        <circle cx={middle.x} cy={middle.y} r="10" className="frame-paper" />
        <text x={middle.x} y={middle.y + 5} textAnchor="middle" className="stage-text">?</text>
      </g>
    );
  }
  // 중간에 막힌 곳은 땅 앞까지 가고, 처음부터 막힌 곳은 길 중간에서 끝난다
  const stop = between(start, end, way === "half" ? 0.8 : 0.45);
  return <g><path d={lineOf(start, stop)} className="ink-line cmp-dash" /><Cross at={stop} /></g>;
}

/** 땅 한 덩이. 위 두 곳은 회사가 가진 넓은 땅, 아래 네 곳은 남의 땅이다 */
function Ground({ land, isHome, isFar }: { land: Land; isHome: boolean; isFar: boolean }) {
  const { name, x, y } = LANDS[land];
  const isBig = land === "naver" || land === "meta";
  const [half, top, thick] = isBig ? [56, y + SURFACE, THICKNESS] : [40, y, 12];
  return (
    <g className="cmp-land" data-far={isFar || undefined}>
      <path d={`M${x - half} ${top}h${half * 2}l-7 ${thick}h-${half * 2 - 14}z`} className={isHome ? "mark-fill" : "ink-soft"} />
      <path d={`M${x - half} ${top}h${half * 2}`} className="ink-line" />
      <text x={x} y={top + (isBig ? 18 : 28)} textAnchor="middle" className={`stage-text ${isHome ? "stage-on-mark" : ""}`}>{name}</text>
    </g>
  );
}

function Stand({ service }: { service: Service }) {
  const { x, y } = standOf(service);
  const hasLand = REACHES[service].home !== null;
  return (
    <g>
      {!hasLand && <path d={`M${x - 30} ${y + 16}q7.5-6 15 0t15 0 15 0 15 0`} className="mark-line" />}
      <rect x={x - 24} y={y - 18} width="48" height="30" className="ink-fill" />
      <text x={x} y={y + 2} textAnchor="middle" className="stage-text cmp-on-ink">{SERVICES[service]}</text>
    </g>
  );
}

function Map({ service }: { service: Service }) {
  const { home, lands } = REACHES[service];
  const others = LAND_ORDER.filter((land) => land !== home);
  return (
    <svg viewBox="0 58 360 190" aria-hidden className="cmp-map">
      {others.map((land) => {
        const [start, end] = bridgeOf(service, land);
        return <Bridge key={land} way={lands[land].way} start={start} end={end} />;
      })}
      {LAND_ORDER.map((land) => <Ground key={land} land={land} isHome={land === home} isFar={lands[land].way === "none"} />)}
      <Stand service={service} />
    </svg>
  );
}

function GroundPanel({ service }: { service: Service }) {
  const { summary, lands } = REACHES[service];
  return (
    <div className="cmp-enter">
      <p className="px-4 pt-4 text-[15px] leading-relaxed text-on-surface">{summary}</p>
      <Map service={service} />
      <ul className="cmp-lands">
        {LAND_ORDER.map((land) => {
          const { way, proofs, text } = lands[land];
          return (
            <li key={land}>
              <p className="cmp-route-head"><strong className="text-on-surface">{LANDS[land].name}</strong><span>{WAY_NAMES[way]}</span>{way !== "unknown" && <Proofs proofs={proofs} />}</p>
              <p className="text-[15px] leading-relaxed text-on-surface-variant">{text}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 서비스를 고르면 어느 땅에 서서 어디까지 다리를 놓았는지 보여 준다 */
export function CompareGround() {
  return (
    <PickLab
      label="세 서비스가 어디까지 닿는지 그린 지도" title="어느 땅에 서 있을까요? 하나씩 눌러 보세요" legend="서비스 고르기"
      group="compare-ground" picks="tabs" options={SERVICE_ORDER.map((service) => SERVICES[service])}
      says={SERVICE_ORDER.map((service) => `${SERVICES[service]}, 닿는 곳: ${reachedBy(service).join(", ")}`)}
      foot="굵은 선은 공식 연결, 끊어진 선은 브라우저 대행, 전화기가 놓인 점선은 전화예요. ×는 막힌 곳, ?는 확인하지 못한 곳이고, 선이 없으면 길이 없다는 뜻이에요. 문서와 보도를 옮긴 그림이라 지금 앱에서는 다를 수 있어요."
    >
      {SERVICE_ORDER.map((service) => <GroundPanel key={service} service={service} />)}
    </PickLab>
  );
}
