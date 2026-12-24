"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { EMPTY_QUERY, isNamed, matchTool, type MapQuery } from "@/lib/ai-map/query";
import { matchTrend, type TrendItem } from "@/lib/ai-map/trends";
import { toolHref, type ToolBrief } from "@/lib/ai-map/view";
import { FINDER_INPUT, FinderFrame } from "./map-finder";
import { isPlainClick } from "./pick-list";
import { useTypedText } from "./use-typed-text";

const HIT_MAX = 5;

/** 지도에 자리가 없는 뜨는 오픈소스. 이름만 찾을 수 있게 짧게 싣는다 */
export type OutsideBrief = Pick<TrendItem, "id" | "name" | "what" | "aliases">;

interface Props {
  tools: readonly ToolBrief[];
  outside: readonly OutsideBrief[];
  checkedOn: string;
  q: string;
  /** 아래 목록에서 치는 동안에는 답을 펴지 않는다(읽던 자리가 밀린다) */
  isOpen: boolean;
  onQuery: (patch: Partial<MapQuery>) => void;
  onTool: (id: string) => void;
  hot: ReactNode;
}

/** 맨 위 찾기. 치는 대로 바로 아래에 답이 나온다 */
export function QuickFind({ tools, outside, checkedOn, q, isOpen, onQuery, onTool, hot }: Props) {
  const [text, setText] = useTypedText(q, onQuery);
  const found = tools.filter((t) => matchTool(t, { ...EMPTY_QUERY, q }, checkedOn));
  const named = found.filter((t) => isNamed(t, q));
  const extra = outside.filter((t) => matchTrend(t, q));
  const shown = [...named, ...found.filter((t) => !named.includes(t))].slice(0, HIT_MAX);
  const count = found.length + extra.length;
  const hasAnswer = isOpen && q.trim() !== "";
  return (
    <FinderFrame hot={hot} search={<input {...FINDER_INPUT} value={text} onChange={(e) => setText(e.target.value)} />}>
      <p role="status" className="sr-only">{hasAnswer ? `${count}개를 찾았어요` : ""}</p>
      {hasAnswer && (
        <div className="mapfind-hits">
          <ul>
            {shown.filter((t) => named.includes(t)).map((t) => <ToolHit key={t.id} tool={t} onTool={onTool} />)}
            {extra.map((t) => (
              <li key={t.id}><a href={`#trend-${t.id}`}><b>{t.name}</b> <span>{t.what}</span> <small>뜨는 오픈소스</small></a></li>
            ))}
            {shown.filter((t) => !named.includes(t)).map((t) => <ToolHit key={t.id} tool={t} onTool={onTool} />)}
          </ul>
          {count === 0 && <p>맞는 이름이 없어요. 하는 일로도 찾아 보세요(예: 받아쓰기, 코드 리뷰).</p>}
          {found.length > HIT_MAX && <a href="#all-tools" className="mapfind-rest">맞는 도구 {found.length}개 모두 보기</a>}
        </div>
      )}
    </FinderFrame>
  );
}

function ToolHit({ tool, onTool }: { tool: ToolBrief; onTool: (id: string) => void }) {
  return (
    <li>
      <Link
        href={toolHref(tool.field, tool.id)}
        prefetch={false}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          onTool(tool.id);
        }}
      >
        <b>{tool.name}</b> <span>{tool.line}</span>
      </Link>
    </li>
  );
}
