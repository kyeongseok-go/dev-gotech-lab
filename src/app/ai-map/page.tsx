import type { Metadata } from "next";
import Link from "next/link";
import { MapExplorer } from "@/components/ai-map/map-explorer";
import { HotLinks } from "@/components/ai-map/map-finder";
import { MapNote } from "@/components/ai-map/map-note";
import { TrendSection } from "@/components/ai-map/trend-section";
import { MapLegend } from "@/components/home/knowledge-figure";
import { JsonLd } from "@/components/seo/json-ld";
import { explorerData } from "@/lib/ai-map/explorer";
import { getAiMap } from "@/lib/ai-map/load";
import { getTrends } from "@/lib/ai-map/load-trends";
import { fullModel } from "@/lib/ai-map/model";
import { recentTools } from "@/lib/ai-map/select";
import type { AiMap } from "@/lib/ai-map/types";
import { checkedRange, SHARE_IMAGE, toolHref } from "@/lib/ai-map/view";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { formatDateDot } from "@/lib/format";
import { STAGE } from "@/lib/graph/home-camera";
import { renderStaticModel } from "@/lib/graph/home-svg";

const RECENT_COUNT = 6;
const TITLE = "AI 도구 지도";

export function generateMetadata(): Metadata {
  const { fields, toolCount } = getAiMap();
  const description = `코딩, 이미지, 영상, 자동화처럼 하려는 일 ${fields.length}가지에서 고르면 먼저 볼 AI 도구와 이유를 알려 줍니다. 도구 ${toolCount}개의 가격, 최신 변화, 한국 이용 조건을 출처와 함께 정리했습니다.`;
  return { title: TITLE, description, alternates: { canonical: "/ai-map" }, openGraph: { type: "website", title: TITLE, description, images: [SHARE_IMAGE] } };
}

export default function AiMapPage() {
  const map = getAiMap();
  const trends = getTrends();
  const outside = trends.groups.flatMap((g) => g.items).filter((t) => t.isOutside).map(({ id, name, what, aliases }) => ({ id, name, what, aliases }));
  const data = explorerData(map);
  const model = fullModel(data.fields, data.tools);
  const { svg, labels } = renderStaticModel(model, model.pillars.findIndex((p) => p.id === map.fields[0].id));

  return (
    <main className="mx-auto max-w-[84rem] px-[var(--gutter)] pb-24 pt-24 md:pt-28">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
            { "@type": "ListItem", position: 2, name: TITLE, item: `${SITE_URL}/ai-map` },
          ],
        }}
      />
      <header className="pb-6 md:pb-8">
        <div className="mb-5 flex items-baseline justify-between gap-6 border-t border-on-surface pt-3">
          <span className="section-label">{TITLE}</span>
          <span className="font-code text-xs tabular text-on-surface-muted">
            도구 <span className="text-on-surface">{map.toolCount}</span>개
            {/* 좁은 화면은 아래 안내에서 날짜를 보여 준다 */}
            <span className="hidden sm:inline">, {checkedRange(map.checkedFrom, map.checkedOn)}</span>
          </span>
        </div>
        <div className="grid grid-cols-12 items-end gap-x-6 gap-y-4">
          <h1 className="col-span-12 type-article-title text-on-surface lg:col-span-7">
            AI로 <span className="marker whitespace-nowrap">무슨 일</span>을 하려고 하나요?
          </h1>
          <p className="col-span-12 type-small text-on-surface-variant lg:col-span-5">
            하려는 일을 고르면 상황마다 먼저 볼 도구와 그 이유를 보여 줘요. 공식 문서와 보도로 확인한 정보이고, 직접 써 보고 쓴 평가는 아니에요.
          </p>
        </div>
      </header>

      <MapExplorer
        {...data}
        labels={labels}
        outside={outside}
        hot={<HotLinks key="hot" trends={trends} />}
        caption={(
          <figcaption key="caption" className="kmap-caption">
            <MapLegend />
            <span className="text-on-surface-muted">기둥이 높을수록 실린 도구가 많아요.</span>
          </figcaption>
        )}
        between={[<TrendSection key="trends" trends={trends} />, <RecentChanges key="recent" map={map} />]}
      >
        {/* 빌드 때 우리 좌표로 만든 문자열이라 외부 입력이 섞이지 않는다 */}
        <svg aria-hidden className="kmap-svg" viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} dangerouslySetInnerHTML={{ __html: svg }} />
      </MapExplorer>
      <MapNote checked={checkedRange(map.checkedFrom, map.checkedOn)} />
    </main>
  );
}

function RecentChanges({ map }: { map: AiMap }) {
  return (
    <section aria-labelledby="recent-changes" className="aimap-recent mt-20 md:mt-28">
      <h2 id="recent-changes" className="type-headline text-on-surface">최근에 바뀐 것</h2>
      <ol className="mt-6 grid gap-x-8 md:grid-cols-2 lg:grid-cols-3">
        {recentTools(map, RECENT_COUNT).map(({ field, tool }) => (
          <li key={tool.id} className="border-t border-on-surface pb-8 pt-3">
            <p className="flex justify-between gap-4 font-code text-xs tabular text-on-surface-muted">
              <span>{formatDateDot(tool.latest!.date!)}</span>
              <span>{field.name}</span>
            </p>
            <h3 className="mt-3 type-title text-on-surface">
              <Link href={toolHref(field.id, tool.id)} prefetch={false} className="transition-colors hover:text-do-primary">{tool.name}</Link>
            </h3>
            <p className="mt-1 type-small text-on-surface-muted">{tool.oneLine}</p>
            <p className="mt-1.5 type-small text-on-surface">{tool.latest!.label}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
