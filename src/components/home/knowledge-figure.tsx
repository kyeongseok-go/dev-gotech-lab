import { buildGraph } from "@/lib/graph/build-graph";
import { STAGE } from "@/lib/graph/home-camera";
import { buildHomeModel, type HomeModel, type ModelDoc } from "@/lib/graph/home-model";
import { FIRST_TOPIC, renderStaticModel } from "@/lib/graph/home-svg";
import { KIND_LABEL } from "@/lib/graph/labels";
import { collectDocLinks, collectDocs } from "@/lib/graph/site-graph";
import { KnowledgeMap } from "./knowledge-map";
import { TopicIndex } from "./map-index";
import { KindMark } from "./map-panel";

const LEGEND: readonly (ModelDoc["kind"] | "topic")[] = ["topic", "post", "project", "showcase"];

/** 카드뉴스는 수가 많아 글과 프로젝트를 덮는다. 홈에서는 빼고 /graph 에서만 보여 준다 */
function getHomeModel(): HomeModel {
  return buildHomeModel(buildGraph(collectDocs().filter((d) => d.kind !== "card"), collectDocLinks()));
}

/** Fig. 02 — 이 사이트의 글과 프로젝트를 주제 기둥에 실로 건 입체 모형 */
export function KnowledgeFigure() {
  const model = getHomeModel();
  if (model.topics.length === 0) return null;
  const { svg, labels } = renderStaticModel(model);
  const count = (kind: ModelDoc["kind"]) => model.docs.filter((d) => d.kind === kind).length;

  return (
    <section aria-labelledby="map-title" className="mb-16 md:mb-24">
      <div className="grid grid-cols-12 items-end gap-x-6 gap-y-3 pb-6 md:pb-7">
        <h2 id="map-title" className="col-span-12 type-headline text-on-surface lg:col-span-8">
          글 {count("post")}편과 프로젝트 {count("project")}개를 <span className="marker whitespace-nowrap">주제 {model.topics.length}개</span>에 걸었다.
        </h2>
        <p className="col-span-12 type-small text-on-surface-variant lg:col-span-4">
          기둥 하나가 주제이고, 기록이 많을수록 높습니다. 끌면 돌아가고, 실에 걸린 점을 누르면 그 글이 열립니다.
        </p>
      </div>
      <figure>
        <KnowledgeMap model={model} labels={labels} firstTopic={FIRST_TOPIC}>
          {/* 빌드 때 우리 좌표로 만든 문자열이라 외부 입력이 섞이지 않는다 */}
          <svg aria-hidden className="kmap-svg" viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} dangerouslySetInnerHTML={{ __html: svg }} />
        </KnowledgeMap>
        <figcaption className="kmap-caption">
          <span className="fig-no">Fig. 02</span>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {LEGEND.map((kind) => (
              <li key={kind} className="inline-flex items-center gap-2">
                <KindMark kind={kind} />
                {KIND_LABEL[kind]} <span className="font-code text-xs tabular text-on-surface-muted">{kind === "topic" ? model.topics.length : count(kind)}</span>
              </li>
            ))}
          </ul>
        </figcaption>
      </figure>
      <TopicIndex model={model} />
    </section>
  );
}
