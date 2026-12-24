import { Search } from "lucide-react";
import type { ReactNode } from "react";
import type { Trends } from "@/lib/ai-map/trends";

const HOT_PER_GROUP = [3, 2] as const;

/** 지도로 들어가는 두 길을 나란히: 이름으로 찾기 | 요즘 뜨는 오픈소스. 홈과 /ai-map 이 함께 쓴다 */
export function FinderFrame({ search, hot, children }: { search: ReactNode; hot: ReactNode; children?: ReactNode }) {
  return (
    <div className="mapfind">
      <search className="mapfind-search"><Search aria-hidden size={18} />{search}</search>
      {children}
      {hot}
    </div>
  );
}

export const FINDER_INPUT = { type: "search", name: "q", "aria-label": "이름으로 찾기", placeholder: "이름으로 찾기: 매포콕, gstack", maxLength: 60, autoComplete: "off" } as const;

/** 최근에 유행한 순서로 몇 개만. 항목의 자리(#trend-)는 브라우저가 직접 찾아가야 :target 이 걸려서 일반 링크를 쓴다 */
export function HotLinks({ trends, page = "" }: { trends: Trends; page?: string }) {
  const count = trends.groups.reduce((n, g) => n + g.items.length, 0);
  const picked = trends.groups.flatMap((g, i) => g.items.slice(0, HOT_PER_GROUP[i] ?? 0));
  return (
    <div className="mapfind-hot">
      <a href={`${page}#trending`} className="mapfind-all">요즘 뜨는 오픈소스 <span className="tabular">{count}</span> <span aria-hidden>{page ? "→" : "↓"}</span></a>
      <ul>
        {picked.map((t) => <li key={t.id}><a href={`${page}#trend-${t.id}`}>{t.name}</a></li>)}
      </ul>
    </div>
  );
}
