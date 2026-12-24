"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MapStage } from "@/components/home/map-stage";
import { loadDetail } from "@/lib/ai-map/detail";
import type { ExplorerData, FieldView } from "@/lib/ai-map/explorer";
import { fullModel } from "@/lib/ai-map/model";
import { unpackMap } from "@/lib/ai-map/pack";
import { parseQuery, toSearch, type MapQuery } from "@/lib/ai-map/query";
import { matchTrend } from "@/lib/ai-map/trends";
import { fieldHref, type ToolBrief } from "@/lib/ai-map/view";
import { padNumber } from "@/lib/format";
import { STAGE } from "@/lib/graph/home-camera";
import { renderStaticModel } from "@/lib/graph/home-svg";
import { isPlainClick, PickList } from "./pick-list";
import { QuickFind, type OutsideBrief } from "./quick-find";
import { ToolDetail } from "./tool-detail";
import { ToolList } from "./tool-list";

const PATH = "/ai-map";
/** 이보다 좁으면 추천과 지도가 위아래로 놓인다. ai-map.css 와 같은 값 */
const STACKED = "(max-width: 1023.98px)";

interface Props extends ExplorerData {
  /** 지도에 자리가 없는 뜨는 오픈소스 */
  outside: readonly OutsideBrief[];
  /** 찾기 옆에 놓는 뜨는 오픈소스 링크 */
  hot: ReactNode;
  /** 지도 아래 범례 */
  caption: ReactNode;
  /** 지도와 목록 사이에 놓는 서버가 그린 구역 */
  between: ReactNode;
}

/** 주소가 밖에서 바뀔 때(뒤로 가기, 메뉴) 알려 준다. 정적 페이지라 주소는 브라우저에서만 읽는다 */
function SearchReader({ onSearch }: { onSearch: (search: string) => void }) {
  const params = useSearchParams();
  useEffect(() => onSearch(window.location.search), [params, onSearch]);
  return null;
}

/**
 * 모형과 정지 도판. 클라이언트 경계 안에서 그려야 SVG 가 HTML 에 한 번만 실린다
 * (서버 컴포넌트에서 넘기면 같은 문자열이 RSC 자료에도 들어간다)
 */
function useStaticMap(fields: readonly FieldView[], tools: readonly ToolBrief[]) {
  return useMemo(() => {
    const model = fullModel(fields, tools);
    const firstPillar = model.pillars.findIndex((p) => p.id === fields[0].id);
    return { model, firstPillar, ...renderStaticModel(model, firstPillar) };
  }, [fields, tools]);
}

/** 주소가 단 하나의 원본이다. 기록에 남길지(push)는 부르는 쪽이 정한다 */
function useMapQuery() {
  const [search, setSearch] = useState("");
  const query = useMemo(() => parseQuery(search), [search]);
  const go = useCallback((patch: Partial<MapQuery>, how: "pushState" | "replaceState") => {
    const next = toSearch({ ...parseQuery(window.location.search), ...patch });
    if (next !== window.location.search) window.history[how](null, "", PATH + next);
    setSearch(next);
  }, []);
  return { query, go, setSearch };
}

export function MapExplorer({ fields: packed, checkedOn, outside, hot, caption, between }: Props) {
  const { query, go, setSearch } = useMapQuery();
  const { fields, tools } = useMemo(() => unpackMap(packed), [packed]);
  const { model, firstPillar, svg, labels } = useStaticMap(fields, tools);
  const [hover, setHover] = useState(-1);
  const [isTopFind, setTopFind] = useState(true);
  const answerRef = useRef<HTMLElement>(null);
  const answerTitle = useRef<HTMLHeadingElement>(null);
  const toolTitle = useRef<HTMLHeadingElement>(null);
  /** 방금 손으로 연 것만 초점을 옮긴다 */
  const moving = useRef<"tool" | "answer" | null>(null);
  const wasOpen = useRef(false);

  const picked = tools.findIndex((t) => t.id === query.tool);
  const tool = picked >= 0 ? tools[picked] : null;
  // 줄여서 공유한 주소에는 분야가 없을 수 있다. 그때는 도구의 분야를 연다
  const fieldOf = (id?: string) => fields.find((f) => f.id === id);
  const field = fieldOf(query.field) ?? fieldOf(tool?.field) ?? fields[0];

  const openTool = (id: string) => {
    const next = tools.find((t) => t.id === id);
    if (!next) return;
    moving.current = "tool";
    // 지금 분야와 이어진 도구면 분야를 그대로 두고, 아니면 도구의 분야로 옮긴다
    const isHere = next.field === field.id || next.also.includes(field.id);
    go({ field: isHere ? field.id : next.field, tool: id }, "pushState");
  };
  /** 맨 위 찾기의 답에서 열면 찾기를 닫는다 */
  const openHit = (id: string) => {
    go({ q: "" }, "replaceState");
    openTool(id);
  };
  const chooseField = (id: string) => {
    go({ field: id, tool: "" }, "pushState");
    // 곧 도구를 열 테니 미리 받아 둔다. 실패하면 도구를 열 때 다시 받고 그때 알린다
    loadDetail(id).catch(() => undefined);
    if (!window.matchMedia(STACKED).matches) return;
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    answerRef.current?.scrollIntoView({ block: "start", behavior: isStill ? "auto" : "smooth" });
  };
  const closeTool = () => {
    moving.current = "answer";
    go({ field: field.id, tool: "" }, "pushState");
  };

  useEffect(() => {
    if (moving.current) (moving.current === "tool" ? toolTitle : answerTitle).current?.focus();
    else if (query.tool) toolTitle.current?.scrollIntoView({ block: "nearest" });
    // 뒤로 가기로 설명이 닫히면 초점이 있던 자리가 사라진다
    else if (wasOpen.current && document.activeElement === document.body) answerTitle.current?.focus({ preventScroll: true });
    moving.current = null;
    wasOpen.current = query.tool !== "";
  }, [query.tool]);
  const onTopFind = useCallback((patch: Partial<MapQuery>) => {
    setTopFind(true);
    go(patch, "replaceState");
  }, [go]);
  const onFilter = useCallback((patch: Partial<MapQuery>) => {
    setTopFind(false);
    go(patch, "replaceState");
  }, [go]);

  return (
    <>
      <Suspense fallback={null}><SearchReader onSearch={setSearch} /></Suspense>
      <QuickFind tools={tools} outside={outside} checkedOn={checkedOn} q={query.q} isOpen={isTopFind} onQuery={onTopFind} onTool={openHit} hot={hot} />
      <Chooser fields={fields} chosen={field.id} onChoose={chooseField} />
      <figure>
        <div className="kmap aimap" data-tool={tool ? "" : undefined}>
          <section ref={answerRef} aria-label="고르는 법" className="aimap-side aimap-answer">
            <div className="aimap-side-body">
              <h2 ref={answerTitle} tabIndex={-1} className="type-headline text-on-surface">{field.name}</h2>
              <p className="mt-2 type-small text-on-surface-variant">{field.summary}</p>
              <PickList picks={field.picks} onTool={openTool} />
            </div>
            <Link href={fieldHref(field.id)} prefetch={false} className="kmap-more aimap-more">
              이 분야 도구 {tools.filter((t) => t.field === field.id).length}개 모두 읽기
            </Link>
          </section>
          <MapStage
            model={model}
            labels={labels}
            firstPillar={firstPillar}
            pillar={model.pillars.findIndex((p) => p.id === field.id)}
            point={hover >= 0 ? hover : picked}
            noun="분야"
            // 화살표로 훑는 것은 기록에 남기지 않는다
            onPillar={(i, byKey) => go({ field: model.pillars[i].id, tool: "" }, byKey ? "replaceState" : "pushState")}
            onPoint={setHover}
            onOpen={(i) => openTool(model.points[i].id)}
          >
            {/* 우리 좌표로 만든 문자열이라 외부 입력이 섞이지 않는다 */}
            <svg aria-hidden className="kmap-svg" viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} dangerouslySetInnerHTML={{ __html: svg }} />
          </MapStage>
          {tool && <ToolDetail key={tool.id} tool={tool} backTo={field.name} headingRef={toolTitle} onBack={closeTool} />}
        </div>
        {caption}
      </figure>
      {between}
      <ToolList fields={fields} tools={tools} checkedOn={checkedOn} query={query} outside={outside.filter((t) => matchTrend(t, query.q))} onQuery={onFilter} />
    </>
  );
}

/** 첫 물음의 답. 자바스크립트가 없으면 분야 페이지로 가는 링크다 */
function Chooser({ fields, chosen, onChoose }: { fields: readonly FieldView[]; chosen: string; onChoose: (id: string) => void }) {
  return (
    <nav aria-label="하려는 일 고르기" className="aimap-chooser">
      <ul>
        {fields.map(({ id, name, intent }, i) => (
          <li key={id}>
            <Link
              href={fieldHref(id)}
              prefetch={false}
              aria-current={id === chosen ? "true" : undefined}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                onChoose(id);
              }}
            >
              <span aria-hidden className="aimap-no">{padNumber(i + 1, 2)}</span>
              <b>{intent}</b>
              <small>{name}</small>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
