"use client";

import Link from "next/link";
import type { FieldView } from "@/lib/ai-map/explorer";
import { EMPTY_QUERY, FLAGS, isFiltered, matchTool, type MapQuery } from "@/lib/ai-map/query";
import { fieldHref, KIND_NAME, TIER_NAME, toolHref, type ToolBrief } from "@/lib/ai-map/view";
import { formatDateDot } from "@/lib/format";
import { LimitBadges } from "./tool-facts";
import { useTypedText } from "./use-typed-text";

const { q: NO_TEXT, free, open, korea, recent } = EMPTY_QUERY;
const NO_FILTER = { q: NO_TEXT, free, open, korea, recent };

interface Props {
  fields: readonly FieldView[];
  tools: readonly ToolBrief[];
  checkedOn: string;
  query: MapQuery;
  /** 지도 밖의 뜨는 오픈소스 가운데 검색어에 맞는 것 */
  outside: readonly { id: string; name: string }[];
  onQuery: (patch: Partial<MapQuery>) => void;
}

/** 전체 목록. 찾기와 거르기는 이 목록에만 걸린다. 자바스크립트가 없으면 거르기 없이 모두 보인다 */
export function ToolList({ fields, tools, checkedOn, query, outside, onQuery }: Props) {
  const found = tools.filter((t) => matchTool(t, query, checkedOn));
  return (
    <section aria-labelledby="all-tools" className="mt-20 md:mt-28">
      <h2 id="all-tools" className="type-headline text-on-surface">도구 전체 목록</h2>
      <p className="mt-3 max-w-2xl type-small text-on-surface-variant">
        분야 안에서는 최근에 바뀐 순서로 놓았어요. 순위가 아니에요. 사용 조건은 확인한 것만 표시했으니, 표시가 없어도 약관은 확인해 주세요.
      </p>
      <Filters query={query} onQuery={onQuery} />
      <p role="status" className="aimap-count">
        <span className="tabular">{isFiltered(query) ? `${tools.length}개 가운데 ${found.length}개` : `모두 ${tools.length}개`}</span>
        {query.recent && <span className="text-on-surface-muted"> 최근 90일은 자료를 확인한 {formatDateDot(checkedOn)}부터 세었어요.</span>}
        {query.free && <span className="text-on-surface-muted"> 가격을 확인하지 못한 도구는 뺐어요.</span>}
      </p>
      {outside.length > 0 && (
        <p className="mt-3 type-small text-on-surface">
          뜨는 오픈소스에도 있어요: {outside.map((t) => <a key={t.id} href={`#trend-${t.id}`} className="text-link mr-3">{t.name}</a>)}
        </p>
      )}
      {found.length === 0 && outside.length === 0 && <p className="py-12 type-body text-on-surface-variant">맞는 도구가 없어요. 검색어를 바꾸거나 거르기를 풀어 보세요.</p>}
      {fields.map(({ id, name }) => <Group key={id} id={id} name={name} tools={found.filter((t) => t.field === id)} />)}
    </section>
  );
}

function Filters({ query, onQuery }: Pick<Props, "query" | "onQuery">) {
  const [text, setText] = useTypedText(query.q, onQuery);
  return (
    <search className="aimap-filters">
      <input
        type="search"
        aria-label="도구 찾기"
        placeholder="이름, 만든 곳, 하는 일"
        maxLength={60}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="aimap-search"
      />
      {FLAGS.map(({ key, label }) => (
        <button key={key} type="button" className="tag-chip aimap-flag" aria-pressed={query[key]} onClick={() => onQuery({ [key]: !query[key] })}>{label}</button>
      ))}
      {isFiltered(query) && <button type="button" className="text-link aimap-clear" onClick={() => onQuery(NO_FILTER)}>모두 지우기</button>}
    </search>
  );
}

function Group({ id, name, tools }: { id: string; name: string; tools: readonly ToolBrief[] }) {
  if (tools.length === 0) return null;
  return (
    <section aria-labelledby={`list-${id}`} className="mt-12">
      <h3 id={`list-${id}`} className="aimap-group">
        <Link href={fieldHref(id)} prefetch={false} className="transition-colors hover:text-do-primary">{name}</Link>
        <span className="font-code text-xs font-normal tabular text-on-surface-muted">{tools.length}</span>
      </h3>
      <ul>
        {tools.map((t) => (
          <li key={t.id} className="aimap-row" data-tool={t.id}>
            <p>
              <Link href={toolHref(id, t.id)} prefetch={false} className="aimap-name">{t.name}</Link>{" "}
              <span className="aimap-maker">{KIND_NAME[t.kind]} · {t.maker}</span>
            </p>
            <div className="type-small text-on-surface-variant">
              <p>{t.line}</p>
              {t.limits.length > 0 && <p className="mt-1.5"><LimitBadges limits={t.limits} /> {t.limitNote}</p>}
            </div>
            <p className="aimap-meta">
              <span>{TIER_NAME[t.tier]}</span>
              {t.date && <span className="tabular text-on-surface-muted">{formatDateDot(t.date)}</span>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
