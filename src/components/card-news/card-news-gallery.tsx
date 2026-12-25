"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABEL,
  GALLERY_LEAD_COUNT as LEAD_COUNT,
  GALLERY_PAGE_SIZE as PAGE_SIZE,
  LOGO_NOTICE,
  SOURCE_KIND_LABEL,
  isMeaningfulTag,
  type CardNewsItem,
  type GalleryCard,
  type SourceKind,
} from "@/lib/card-news";
import { CardThumb } from "./card-thumb";
import { TitleText } from "./title-text";
import { useCardIndex } from "./use-card-index";

export type { CardNewsItem };

const CATEGORY_FILTERS = [
  { key: "all", label: "전체" },
  { key: "ai", label: "AI" },
  { key: "dev", label: "개발" },
  { key: "trend", label: "트렌드" },
  { key: "news", label: "뉴스" },
] as const;

const SOURCE_FILTERS: { key: SourceKind | "all"; label: string }[] = [
  { key: "all", label: "모든 출처" },
  { key: "official", label: SOURCE_KIND_LABEL.official },
  { key: "community", label: SOURCE_KIND_LABEL.community },
  { key: "korean", label: SOURCE_KIND_LABEL.korean },
  { key: "media", label: SOURCE_KIND_LABEL.media },
];

interface Filters {
  q: string;
  cat: string;
  tag: string;
  src: string;
}
const EMPTY: Filters = { q: "", cat: "all", tag: "", src: "all" };
const isEmptyFilters = (f: Filters) => !f.q && f.cat === "all" && !f.tag && f.src === "all";

/** URL ?q=&cat=&tag=&src= ↔ 상태. 정적 페이지 그대로 두기 위해 history API 로만 동기화 */
function readFilters(): Filters {
  const sp = new URLSearchParams(window.location.search);
  return {
    q: sp.get("q") ?? "",
    cat: sp.get("cat") ?? "all",
    tag: sp.get("tag") ?? "",
    src: sp.get("src") ?? "all",
  };
}
function writeFilters(f: Filters) {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.cat !== "all") sp.set("cat", f.cat);
  if (f.tag) sp.set("tag", f.tag);
  if (f.src !== "all") sp.set("src", f.src);
  const qs = sp.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

function matches(card: GalleryCard, f: Filters): boolean {
  if (f.cat !== "all" && card.category !== f.cat) return false;
  if (f.src !== "all" && card.source?.kind !== f.src) return false;
  if (f.tag && !card.tags.some((t) => t.toLowerCase() === f.tag.toLowerCase())) return false;
  if (f.q) {
    const needle = f.q.trim().toLowerCase();
    const hay = `${card.title} ${card.original_title ?? ""} ${card.excerpt} ${card.tags.join(" ")} ${card.source?.name ?? ""}`.toLowerCase();
    if (!hay.includes(needle)) return false;
  }
  return true;
}

/* ── 목록 한 줄 ── */

/** 그 카드의 주제 — 자주 쓰는 태그, 없으면 분류. 드문 태그는 제목에서 뽑힌 낱말("Adding")일 때가 많아 쓰지 않는다 */
function topicOf(card: GalleryCard, popular: string[]): string {
  const tags = card.tags.filter(isMeaningfulTag);
  return popular.find((t) => tags.includes(t)) ?? CATEGORY_LABEL[card.category] ?? card.category;
}

function CardRow({ card, topic }: { card: GalleryCard; topic: string }) {
  return (
    <li>
      <Link href={`/card-news/${card.id}`} className="cn-row">
        <CardThumb card={card} size="row" />
        <span className="cn-row-date">{card.dateDot.slice(5)}</span>
        <span className="cn-row-topic">{topic}</span>
        <span className="cn-row-title"><TitleText>{card.title}</TitleText></span>
        <span className="cn-row-source">{card.source?.name}</span>
      </Link>
    </li>
  );
}

interface MonthGroup {
  month: string;
  cards: GalleryCard[];
}

/** 날짜순 목록을 달마다 묶는다 */
function groupByMonth(cards: GalleryCard[]): MonthGroup[] {
  return cards.reduce<MonthGroup[]>((groups, card) => {
    const month = card.dateDot.slice(0, 7);
    const last = groups[groups.length - 1];
    return last?.month === month
      ? [...groups.slice(0, -1), { month, cards: [...last.cards, card] }]
      : [...groups, { month, cards: [card] }];
  }, []);
}

/* ── 메인 갤러리 ── */
interface CardNewsGalleryProps {
  /** 최신 카드 — 서버에서 그린 채로 받는다 */
  lead: ReactNode;
  /** 첫 화면 카드(최신 1 + 목록 1쪽) — 서버(빌드 시점)에서 계산 */
  initialCards: GalleryCard[];
  /** 전체 카드 수 */
  total: number;
  /** 분류별 카드 수 (all 포함) */
  categoryCounts: Record<string, number>;
  popularTags: string[];
}

/**
 * 목록 응답에는 첫 화면 카드만 싣고(카드 수와 무관한 크기), 필터·검색·더 보기를 처음 쓰면
 * 정적 인덱스(/card-news/index.json)를 한 번 불러와 그 뒤로는 클라이언트에서 거른다.
 */
export default function CardNewsGallery({ lead, initialCards, total, categoryCounts, popularTags }: CardNewsGalleryProps) {
  const { all, failed, ensureAll } = useCardIndex(initialCards, total);
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [ready, setReady] = useState(false);

  // 첫 렌더 후 URL 의 필터를 반영 (서버 HTML 은 기본 필터 그대로 정적 생성) — 필터가 있으면 전체 카드를 불러온다
  useEffect(() => {
    const fromUrl = readFilters();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters(fromUrl);
    setReady(true);
    if (isEmptyFilters(fromUrl)) return;
    void ensureAll();
  }, [ensureAll]);

  useEffect(() => {
    if (ready) writeFilters(filters);
  }, [filters, ready]);

  const update = (patch: Partial<Filters>) => {
    void ensureAll();
    setFilters((f) => ({ ...f, ...patch }));
    setVisible(PAGE_SIZE);
  };

  const showMore = async () => {
    if (await ensureAll()) setVisible((v) => v + PAGE_SIZE);
  };

  const cards = all ?? initialCards;
  /** 필터를 썼는데 전체 카드를 아직 못 불러온 상태 — 일부 카드로 거른 틀린 결과를 보여 주지 않는다 */
  const loading = !all && !isEmptyFilters(filters);
  const filtered = cards.filter((c) => matches(c, filters));
  const isNarrowed = !isEmptyFilters(filters);
  // 거르지 않은 화면에는 최신 카드가 위에 크게 나오므로 목록에서 되풀이하지 않는다
  const rows = isNarrowed ? filtered : filtered.slice(LEAD_COUNT);
  // 전체를 안 불러온 기본 화면에서는 총수를 서버가 준 전체 수로 계산
  const rowTotal = all ? rows.length : total - LEAD_COUNT;
  const months = groupByMonth(rows.slice(0, visible));
  const countOf = (key: string) => categoryCounts[key] ?? 0;

  return (
    <div>
      {/* 거르면 조건에 맞지 않을 수 있는 최신 카드는 빼고 결과만 보여 준다 (새로고침해도 같은 화면) */}
      {!isNarrowed && lead}

      {/* 필터 막대 */}
      <div className="border-y border-hairline">
        <div className="flex flex-col gap-0 md:flex-row md:items-stretch">
          <div role="group" aria-label="분류" className="flex overflow-x-auto [scrollbar-width:none] md:flex-1">
            {CATEGORY_FILTERS.map((f) => {
              const active = filters.cat === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ cat: f.key })}
                  className={cn(
                    "relative inline-flex h-12 flex-none items-center gap-2 px-3 md:px-4 text-sm transition-colors",
                    active
                      ? "font-semibold text-on-surface after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:bg-do-primary"
                      : "font-medium text-on-surface-muted hover:text-on-surface",
                  )}
                >
                  {f.label}
                  <span className="font-code tabular text-[10px] text-on-surface-muted">{String(countOf(f.key)).padStart(2, "0")}</span>
                </button>
              );
            })}
          </div>
          <label className="flex h-12 items-center gap-2 border-t border-hairline md:w-80 md:border-l md:border-t-0 md:pl-4">
            <Search aria-hidden size={16} className="text-on-surface-muted" />
            <span className="sr-only">카드뉴스 검색</span>
            <input
              type="search"
              value={filters.q}
              onChange={(e) => update({ q: e.target.value })}
              placeholder="제목·요약·태그·출처 검색"
              className="h-full w-full min-w-0 bg-transparent text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="cn-chips">
        <div role="group" aria-label="출처 유형" className="cn-chip-row">
          <span className="cn-chip-label">출처</span>
          {SOURCE_FILTERS.map((s) => (
            <button key={s.key} type="button" aria-pressed={filters.src === s.key} onClick={() => update({ src: s.key })} className="tag-chip">
              {s.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="태그" className="cn-chip-row">
          <span className="cn-chip-label">주제</span>
          {popularTags.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={filters.tag === tag}
              onClick={() => update({ tag: filters.tag === tag ? "" : tag })}
              className="tag-chip"
            >
              #{tag}
            </button>
          ))}
        </div>
      </div>

      {isNarrowed && !loading && (
        <div className="mb-6 flex flex-wrap items-center gap-3 font-code text-xs text-on-surface-muted" aria-live="polite">
          <span className="tabular">
            결과 <span className="font-bold text-on-surface">{filtered.length}</span>건
          </span>
          <button type="button" onClick={() => update(EMPTY)} className="text-link inline-flex items-center gap-1">
            <X aria-hidden size={12} /> 필터 해제
          </button>
        </div>
      )}

      {failed ? (
        <p role="alert" className="py-20 text-center type-body text-on-surface-variant">
          카드 목록을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.
        </p>
      ) : loading ? (
        <p role="status" aria-busy="true" className="py-20 text-center type-body text-on-surface-muted">
          카드 목록을 불러오는 중…
        </p>
      ) : filtered.length === 0 ? (
        <p className="py-20 text-center type-body text-on-surface-variant">조건에 맞는 카드뉴스가 없습니다.</p>
      ) : (
        <section aria-labelledby="archive-title" className="cn-list">
          <div className="lab-head">
            <span className="lab-index">§A</span>
            <h2 id="archive-title" className="type-label text-on-surface">{isNarrowed ? "검색 결과" : "지난 카드"}</h2>
            <span className="font-code text-xs text-on-surface-muted tabular">
              {Math.min(visible, rowTotal)} / {rowTotal}
            </span>
          </div>
          {months.map(({ month, cards: monthCards }) => (
            <section key={month} aria-label={`${month.replace(".", "년 ")}월`} className="cn-month">
              <h3>{month}</h3>
              <ul>
                {monthCards.map((card) => (
                  <CardRow key={card.id} card={card} topic={topicOf(card, popularTags)} />
                ))}
              </ul>
            </section>
          ))}
          {visible < rowTotal && (
            <div className="mt-8 flex justify-center">
              <button type="button" onClick={showMore} className="btn-outline inline-flex h-11 px-6 text-sm">
                더 보기
                <span className="font-code text-xs tabular">+{Math.min(PAGE_SIZE, rowTotal - visible)}</span>
              </button>
            </div>
          )}
          <p className="cn-legal">{LOGO_NOTICE}</p>
        </section>
      )}
    </div>
  );
}
