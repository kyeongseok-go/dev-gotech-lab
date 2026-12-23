import { buildGraph } from "@/lib/graph/build-graph";
import { STAGE } from "@/lib/graph/home-camera";
import { buildMapModel } from "@/lib/graph/home-model";
import { recordsForMap } from "@/lib/graph/home-records";
import { FIRST_PILLAR, renderStaticModel } from "@/lib/graph/home-svg";
import { collectDocLinks, collectDocs } from "@/lib/graph/site-graph";
import { KnowledgeMap } from "./knowledge-map";
import { PillarIndex } from "./map-index";
import { KindMark } from "./map-panel";

const NOUN = "주제";

/** Fig. 02 — 이 사이트의 글과 프로젝트를 주제 기둥에 실로 건 입체 모형. 다른 내용을 실으려면 이 파일의 입력과 글귀만 바꾼다 */
export function KnowledgeFigure() {
  // 카드뉴스는 수가 많아 글과 프로젝트를 덮으므로 그래프를 만들기 전에 뺀다
  const { pillars, points } = recordsForMap(buildGraph(collectDocs().filter((d) => d.kind !== "card"), collectDocLinks()));
  const model = buildMapModel(pillars, points);
  if (model.pillars.length === 0) return null;
  const { svg, labels } = renderStaticModel(model);
  const countOf = (kind: string) => points.filter((p) => p.kind === kind).length;

  return (
    <section aria-labelledby="map-title" className="mb-16 md:mb-24">
      <div className="grid grid-cols-12 items-end gap-x-6 gap-y-3 pb-6 md:pb-7">
        <h2 id="map-title" className="col-span-12 type-headline text-on-surface lg:col-span-8">
          글 {countOf("글")}편과 프로젝트 {countOf("프로젝트")}개를 <span className="marker whitespace-nowrap">주제 {model.pillars.length}개</span>에 걸었다.
        </h2>
        <p className="col-span-12 type-small text-on-surface-variant lg:col-span-4">기둥 하나가 주제이고, 기록이 많을수록 높습니다.</p>
      </div>
      <figure>
        <KnowledgeMap model={model} labels={labels} firstPillar={FIRST_PILLAR} noun={NOUN} more={{ label: "이 주제를 그래프에서 보기", hrefBase: "/graph?node=" }}>
          {/* 빌드 때 우리 좌표로 만든 문자열이라 외부 입력이 섞이지 않는다 */}
          <svg aria-hidden className="kmap-svg" viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} dangerouslySetInnerHTML={{ __html: svg }} />
        </KnowledgeMap>
        <figcaption className="kmap-caption">
          <span className="fig-no">Fig. 02</span>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {[{ kind: "pillar" as const, name: NOUN, count: model.pillars.length }, ...model.kinds.map((name, kind) => ({ kind, name, count: countOf(name) }))].map(({ kind, name, count }) => (
              <li key={kind} className="inline-flex items-center gap-2">
                <KindMark kind={kind} />
                {name} <span className="font-code text-xs tabular text-on-surface-muted">{count}</span>
              </li>
            ))}
          </ul>
        </figcaption>
      </figure>
      <PillarIndex model={model} noun={NOUN} />
    </section>
  );
}
