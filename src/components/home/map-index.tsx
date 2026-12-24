"use client";

import Link from "next/link";
import type { MapModel } from "@/lib/graph/home-model";

/** 도판과 같은 내용의 링크 목록. 모형 데이터를 함께 쓰려고 클라이언트 경계 안에 둔다(HTML 에 두 번 실리지 않는다) */
export function PillarIndex({ model, noun }: { model: MapModel; noun: string }) {
  return (
    <details className="kmap-index">
      <summary>
        {noun}별 목록으로 보기 <span className="font-code text-xs tabular text-on-surface-muted">{model.pillars.length}</span>
      </summary>
      <ul className="columns-1 gap-10 pb-4 pt-6 sm:columns-2 lg:columns-3">
        {model.pillars.map((t, i) => (
          <li key={t.id} className="mb-8 break-inside-avoid border-t border-on-surface pt-3">
            <p className="font-semibold text-on-surface">{t.name}</p>
            <ul className="mt-2">
              {t.points.filter((d) => model.points[d].pillars[0] === i).map((d) => (
                <li key={d} className="border-t border-hairline">
                  <Link href={model.points[d].href} prefetch={false} className="block py-2 type-small text-on-surface-variant transition-colors hover:text-do-primary">
                    {model.points[d].title}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  );
}
