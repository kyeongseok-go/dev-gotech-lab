import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { FINDER_INPUT, FinderFrame, HotLinks } from "@/components/ai-map/map-finder";
import { getAiMap } from "@/lib/ai-map/load";
import { getTrends } from "@/lib/ai-map/load-trends";
import { homeCount, homeModel } from "@/lib/ai-map/model";
import { MARK_NAMES } from "@/lib/ai-map/view";
import { STAGE } from "@/lib/graph/home-camera";
import { renderStaticModel } from "@/lib/graph/home-svg";
import { KnowledgeMap } from "./knowledge-map";
import { PillarIndex } from "./map-index";
import { MarkIcon } from "./map-panel";

const NOUN = "분야";

/** Fig. 02 — AI 도구 지도의 맛보기. 전체는 /ai-map 에 있다 */
export function KnowledgeFigure() {
  const map = getAiMap();
  if (map.fields.length === 0) return null;
  const model = homeModel(map);
  const { svg, labels } = renderStaticModel(model);

  return (
    <section aria-labelledby="map-title" className="mb-16 md:mb-24">
      <div className="grid grid-cols-12 items-end gap-x-6 gap-y-3 pb-6 md:pb-7">
        <h2 id="map-title" className="col-span-12 type-headline text-on-surface lg:col-span-8">
          AI 도구와 유용한 도구 {map.toolCount}개를 <span className="marker whitespace-nowrap">하려는 일 {map.fields.length}가지</span>로 나눴다.
        </h2>
        <p className="col-span-12 type-small text-on-surface-variant lg:col-span-4">
          기둥 하나가 분야이고, 도구가 많을수록 높아요. 여기에는 분야마다 {homeCount(map)}개씩만 걸었어요.{" "}
          <Link href="/ai-map" className="group inline-flex items-center gap-1 font-semibold text-on-surface transition-colors hover:text-do-primary">
            전체 지도 보기
            <ArrowUpRight aria-hidden size={14} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </p>
      </div>
      <FinderFrame
        hot={<HotLinks trends={getTrends()} page="/ai-map" />}
        search={(
          <form action="/ai-map">
            <input {...FINDER_INPUT} />
            <button type="submit">찾기</button>
          </form>
        )}
      />
      <figure>
        <KnowledgeMap model={model} labels={labels} firstPillar={0} noun={NOUN} more={{ label: "이 분야에서 고르는 법 보기", hrefBase: "/ai-map?field=" }}>
          {/* 빌드 때 우리 좌표로 만든 문자열이라 외부 입력이 섞이지 않는다 */}
          <svg aria-hidden className="kmap-svg" viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} dangerouslySetInnerHTML={{ __html: svg }} />
        </KnowledgeMap>
        <figcaption className="kmap-caption">
          <span className="fig-no">Fig. 02</span>
          <MapLegend />
        </figcaption>
      </figure>
      <PillarIndex model={model} noun={NOUN} />
    </section>
  );
}

/** 기둥과 네 가지 기호의 뜻 */
export function MapLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1">
      <li className="inline-flex items-center gap-2"><MarkIcon mark="pillar" />{NOUN}</li>
      {MARK_NAMES.map((name, mark) => (
        <li key={name} className="inline-flex items-center gap-2"><MarkIcon mark={mark} />{name}</li>
      ))}
    </ul>
  );
}
