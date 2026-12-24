"use client";

import { useState, type ReactNode } from "react";
import type { MapModel } from "@/lib/graph/home-model";
import type { StaticModel } from "@/lib/graph/home-svg";
import { MapPanel } from "./map-panel";
import { MapStage } from "./map-stage";

interface Props {
  model: MapModel;
  labels: StaticModel["labels"];
  firstPillar: number;
  noun: string;
  /** 표제란 맨 아래 링크. 주소 뒤에 기둥 id 가 붙는다 */
  more: { label: string; hrefBase: string };
  children: ReactNode;
}

/** 홈의 Fig. 02 — 모형과 표제란이 고른 기둥, 짚은 점을 함께 쓴다 */
export function KnowledgeMap({ model, labels, firstPillar, noun, more, children }: Props) {
  const [pillar, setPillar] = useState(firstPillar);
  const [point, setPoint] = useState(-1);
  const choose = (index: number) => {
    setPillar(index);
    setPoint(-1);
  };
  const step = (by: number) => choose((pillar + by + model.pillars.length) % model.pillars.length);
  return (
    <div className="kmap">
      <MapStage model={model} labels={labels} firstPillar={firstPillar} pillar={pillar} point={point} noun={noun} onPillar={choose} onPoint={setPoint}>
        {children}
      </MapStage>
      <MapPanel model={model} noun={noun} more={more} pillar={pillar} point={point} onStep={step} onPoint={setPoint} />
    </div>
  );
}
