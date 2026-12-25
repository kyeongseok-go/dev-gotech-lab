/**
 * 카드 한 건을 "질문 하나 · 도판 하나" 장들로 나눈다.
 * 데이터에 있는 문장과 숫자만 옮기고, 답할 내용이 없는 질문은 장을 만들지 않는다.
 */
import {
  cleanText,
  splitSentences,
  type CardView,
} from "../../lib/card-news";
import { isHedged, isRetracted } from "./number-kind";
import { comparableAmounts, findNumbers, koreanValue, type NumberFact } from "./numbers";

export interface NumberRow {
  value: string;
  /** 값이 놓인 구절(앞/뒤) 또는 짧은 설명 */
  before: string;
  after: string;
}

export type Figure =
  /** 같은 단위 값 비교 — 0에서 시작하는 막대 */
  | { kind: "bars"; caption: string; rows: { name: string; value: string; ratio: number }[] }
  /** 100% 가운데 얼마인가. cut 이면 이전(100%)에서 그만큼 빠졌다는 뜻 */
  | { kind: "shares"; rows: (NumberRow & { percent: number; cut: boolean })[] }
  /** 기준 1과 N배 */
  | { kind: "multiple"; row: NumberRow; ratio: number }
  /** 숫자 크게 (1~3개) */
  | { kind: "numbers"; rows: NumberRow[] }
  /** 앞 → 뒤로 바뀐 값, 또는 순서대로 이어지는 단계 */
  | { kind: "flow"; steps: string[]; changed: boolean }
  /** 원문이 이 카드까지 온 길 */
  | { kind: "route"; steps: { name: string; note: string }[] };

export type SlideKey = "what" | "why" | "more" | "numbers" | "source";

export interface StorySlide {
  key: SlideKey;
  question: string;
  text?: string;
  points?: string[];
  figure?: Figure;
  /** 본문 아래 작은 안내 */
  note?: string;
}

const QUESTION: Record<SlideKey, string> = {
  what: "무슨 일이에요?",
  why: "왜 중요해요?",
  more: "더 알아 둘 점은요?",
  numbers: "숫자로 보면요?",
  source: "어디서 나온 이야기예요?",
};

const MAX_ROWS = 3;
const MAX_POINTS = 3;
const TEXT_MAX = 240;
const POINT_MAX = 160;
const HANGUL = /[가-힣]/;
const SENTENCE_DONE = /[.!?。！？…]["”’')\]]?$/;

function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const cut = head.lastIndexOf(" ");
  return `${(cut > max * 0.6 ? head.slice(0, cut) : head).replace(/[,.;:\s]+$/, "")}…`;
}

/** 이보다 긴 요약은 수집할 때 글자 수로 잘렸을 수 있다 (파이프라인 상한 240자) */
const MAYBE_CUT = 200;
/** 이보다 짧은 첫 문장은 혼자서 답이 되지 못해 다음 문장과 잇는다 */
const FIRST_MIN = 24;

/** 요약을 문장으로 나눈다. 중간에 잘린 끝 문장은 완결된 문장이 따로 있으면 버린다 */
export function storySentences(body: string, mayBeCut: boolean): string[] {
  const all = splitSentences(body);
  const done = mayBeCut && !SENTENCE_DONE.test(body) ? all.slice(0, -1) : all;
  const [first, second, ...rest] = done.length > 0 ? done : all;
  if (first === undefined) return [];
  if (second === undefined) return [first];
  return first.length < FIRST_MIN ? [`${first} ${second}`, ...rest] : [first, second, ...rest];
}

/* ── 화살표로 적힌 순서 ── */

const STEP_MAX = 18;

/** "이슈 → 명세 → PR 까지" 처럼 원문이 화살표로 적은 순서만 도판으로 옮긴다. 계획·협상 중인 변화는 이미 바뀐 것처럼 보이므로 뺀다 */
export function findFlow(sentence: string): Extract<Figure, { kind: "flow" }> | null {
  const parts = sentence.split(/\s*→\s*/);
  if (parts.length < 2 || isHedged(sentence)) return null;
  const first = parts[0].split(/(?<!\d)\.\s*|[,('"‘“:—]\s*|(?<=[을를이가은는에])\s+/).pop()?.trim() ?? "";
  const last = parts[parts.length - 1].split(/\s*(?:까지|로 |으로 |출시|(?<!\d)\.|[,)'"’”—])/)[0].trim();
  const steps = [first, ...parts.slice(1, -1).map((p) => p.trim()), last];
  if (steps.some((s) => !s || s.length > STEP_MAX)) return null;
  return { kind: "flow", steps, changed: steps.length === 2 && steps.every((s) => /^\d/.test(s)) };
}

/* ── 숫자 장 ── */

const toRow = ({ value, before, after }: NumberFact): NumberRow => ({ value, before, after });

function figureFromFacts(facts: NumberFact[]): { figure: Figure; used: NumberFact[] } | null {
  // 몫과 감소는 막대의 "전체"가 뜻하는 것이 달라 한 도판에 섞지 않는다
  const lead = facts.find((f) => f.kind === "share" || f.kind === "cut");
  const shares = facts.filter((f) => f.kind === lead?.kind).slice(0, MAX_ROWS);
  if (shares.length > 0) {
    return { figure: { kind: "shares", rows: shares.map((f) => ({ ...toRow(f), percent: f.amount, cut: f.kind === "cut" })) }, used: shares };
  }
  const multiple = facts.find((f) => f.kind === "multiple");
  if (multiple) return { figure: { kind: "multiple", row: toRow(multiple), ratio: multiple.amount }, used: [multiple] };
  const used = facts.slice(0, MAX_ROWS);
  return used.length > 0 ? { figure: { kind: "numbers", rows: used.map(toRow) }, used } : null;
}

/** 파이프라인이 따로 저장한 비교·숫자 (2026-12 이후 카드) */
function storedFigure(card: CardView): Figure | null {
  const items = card.comparison?.items ?? [];
  const amounts = comparableAmounts(items.map((i) => i.value));
  if (card.comparison && amounts && !isRetracted(`${card.title} ${card.body}`)) {
    const max = Math.max(...amounts);
    return {
      kind: "bars",
      caption: card.comparison.label,
      rows: items.map((item, i) => ({ name: item.name, value: koreanValue(item.value), ratio: amounts[i] / max })),
    };
  }
  const rows = (card.key_numbers ?? []).slice(0, MAX_ROWS).map((n) => ({ value: koreanValue(n.value), before: "", after: n.label }));
  return rows.length > 0 ? { kind: "numbers", rows } : null;
}

/** Hacker News 피드가 요약 대신 남긴 반응 수치 */
function reactionFigure(card: CardView): Figure | null {
  if (!card.reaction) return null;
  return {
    kind: "numbers",
    rows: [
      { value: `${card.reaction.points}점`, before: "", after: "Hacker News 추천" },
      { value: `${card.reaction.comments}개`, before: "", after: "Hacker News 댓글" },
    ],
  };
}

function numbersSlide(card: CardView, facts: NumberFact[]): { slide: StorySlide; used: NumberFact[] } | null {
  const stored = storedFigure(card);
  const found = stored ? { figure: stored, used: [] } : figureFromFacts(facts);
  const figure = found?.figure ?? reactionFigure(card);
  if (!figure) return null;
  const note = found ? undefined : "카드를 만든 날의 집계예요. 지금은 다를 수 있어요.";
  return { slide: { key: "numbers", question: QUESTION.numbers, figure, note }, used: found?.used ?? [] };
}

function sourceSlide(card: CardView): StorySlide {
  const { source } = card;
  const here = { name: "GoTechy", note: `${card.dateDot} 카드 ${card.serial}` };
  if (!source) return { key: "source", question: QUESTION.source, text: "원문 링크가 없는 카드예요." };
  const via = card.reaction && source.name !== "Hacker News" ? [{ name: "Hacker News", note: "여기서 발견" }] : [];
  return {
    key: "source",
    question: QUESTION.source,
    text: source.isMediaLink ? "Reddit에 올라온 이미지·영상 파일이에요. 기사 본문은 아니에요." : undefined,
    figure: { kind: "route", steps: [{ name: source.name, note: source.host }, ...via, here] },
  };
}

export function buildStory(card: CardView): StorySlide[] {
  const sentences = storySentences(card.body, card.summary.length >= MAYBE_CUT);
  const [first = card.title, ...rest] = sentences;
  const numbers = numbersSlide(card, findNumbers(sentences, card.title));
  // 숫자 장에 통째로 나오는 문장은 "더 알아 둘 점"에서 되풀이하지 않는다
  const shown = new Set((numbers?.used ?? []).filter((f) => f.whole).map((f) => f.sentence));
  // 요점이 있는 카드는 요약 전체와 요점이 슬라이드 위에 나오므로 여기서 되풀이하지 않는다
  const points = card.points.length > 0 ? [] : rest.filter((_, i) => !shown.has(i + 1)).slice(0, MAX_POINTS);
  const why = cleanText(card.why ?? "") || cleanText(card.content);
  const flowOf = (sentence: string) => (isRetracted(`${card.title} ${card.body}`) ? null : findFlow(sentence));
  const english = !HANGUL.test(card.body || card.title);

  const what: StorySlide = {
    key: "what",
    question: QUESTION.what,
    text: shorten(first, TEXT_MAX),
    figure: flowOf(first) ?? undefined,
    note: english ? "영어 원문을 그대로 옮긴 문장이에요." : undefined,
  };
  const moreFlow = points.map(flowOf).find(Boolean) ?? undefined;
  const others: StorySlide[] = [
    ...(why ? [{ key: "why" as const, question: QUESTION.why, text: why, note: "원문을 바탕으로 덧붙인 해석이에요." }] : []),
    ...(points.length > 0
      ? [{ key: "more" as const, question: QUESTION.more, points: points.map((p) => shorten(p, POINT_MAX)), figure: moreFlow }]
      : []),
    ...(numbers ? [numbers.slide] : []),
    sourceSlide(card),
  ];
  // 요점이 있는 카드는 무슨 일인지를 바로 위 문단에서 이미 읽었다. 넘길 장이 두 장은 남을 때만 뺀다
  return card.points.length > 0 && others.length >= 2 ? others : [what, ...others];
}
