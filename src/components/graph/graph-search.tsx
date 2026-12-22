"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { Search } from "lucide-react";
import type { GraphNode } from "@/lib/graph/build-graph";
import { KIND_LABEL } from "@/lib/graph/labels";
import { searchNodes } from "@/lib/graph/search";

interface Props {
  nodes: GraphNode[];
  onSelect: (index: number) => void;
}

/** 제목·설명 검색. 방향키로 고르고 Enter 로 그래프를 그 노드로 옮긴다(ARIA combobox) */
export function GraphSearch({ nodes, onSelect }: Props) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [open, setOpen] = useState(false);
  const results = useMemo(() => searchNodes(nodes, query), [nodes, query]);
  const showList = open && query.trim().length > 0;

  const choose = (index: number) => {
    onSelect(index);
    setQuery(nodes[index].label);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 한글 조합 중 Enter 는 글자 확정이다. Safari 는 이때 isComposing 이 false 라 keyCode 229 도 본다
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    if (e.key === "Escape") setOpen(false);
    if (!showList || results.length === 0) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (cursor + (e.key === "ArrowDown" ? 1 : results.length - 1)) % results.length;
      setCursor(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(results[cursor]);
    }
  };

  return (
    <div className="relative w-full md:max-w-sm" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-muted" />
      <input
        type="text" role="combobox" aria-label="그래프에서 찾기" aria-expanded={showList} aria-controls={listId}
        aria-autocomplete="list" aria-activedescendant={showList && results.length > 0 ? `${listId}-${cursor}` : undefined}
        autoComplete="off" placeholder="주제나 글 제목으로 찾기" value={query}
        className="h-11 w-full border border-hairline bg-page pl-9 pr-3 text-base text-on-surface placeholder:text-on-surface-muted focus:border-on-surface"
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
      />
      <ul id={listId} role="listbox" aria-label="검색 결과" hidden={!showList || results.length === 0}
        className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto border border-on-surface bg-page">
        {results.map((index, i) => (
          <li
            key={nodes[index].id} id={`${listId}-${i}`} role="option" aria-selected={i === cursor}
            className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2.5 text-[15px] text-on-surface ${i === cursor ? "bg-surface-container-low" : ""}`}
            onPointerDown={(e) => e.preventDefault()} onPointerEnter={() => setCursor(i)} onClick={() => choose(index)}
          >
            <span className="line-clamp-1">{nodes[index].label}</span>
            <span className="shrink-0 text-[13px] text-on-surface-muted">{KIND_LABEL[nodes[index].kind]}</span>
          </li>
        ))}
      </ul>
      {showList && results.length === 0 && (
        <p role="status" className="absolute inset-x-0 top-full z-20 mt-1 border border-on-surface bg-page px-3 py-2.5 text-[15px] text-on-surface-variant">
          맞는 항목이 없습니다. 다른 낱말로 찾아보세요.
        </p>
      )}
    </div>
  );
}
