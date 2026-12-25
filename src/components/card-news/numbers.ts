/**
 * 카드 문장에서 도판에 쓸 숫자를 찾는다.
 * 원문에 적힌 표기를 그대로 돌려주고, 환산하거나 새 값을 계산하지 않는다.
 * 제품 이름·버전·날짜에 든 숫자(GPT-5.6, Qwen 27B, 2026년)는 뜻이 있는 양이 아니므로 뺀다.
 */

import { isHedged, isRetracted, kindOf, type NumberKind } from "./number-kind";

export interface NumberFact {
  /** 원문 표기 그대로 ("80%", "8000억원", "1위") */
  value: string;
  /** 비율·배수일 때 막대 길이에 쓰는 값 */
  amount: number;
  kind: NumberKind;
  /** 숫자가 든 구절을 값 앞뒤로 나눈 것 */
  before: string;
  after: string;
  /** 몇 번째 문장에서 나왔나 */
  sentence: number;
  /** 구절이 문장 전체인가 (앞뒤를 잘라 내지 않았나) */
  whole: boolean;
}

const NUM = String.raw`\d+(?:,\d{3})*(?:\.\d+)?`;
const KO_NOUN = "명|건|개|곳|장|종|대|앱|원|유로|달러|토큰|점|위안|엔";
const KO_UNIT = String.raw`(?:[천만억조](?:\s?(?:${KO_NOUN})(?![가-힣]*급))?|배|위|명|건|개|곳|회|점|유로|달러|토큰|시간|주|개월)(?=$|[^가-힣]|[가이은는을를의에로과와도만까씩]|부터|이상|동안|안|짜리|규모|차이|돌파|만에)`;
const EN_SCALE = String.raw`(?:\s?(?:k|M|B|T|million|billion|trillion)\b)?`;
const EN_NOUN =
  "total parameters|active parameters|parameters|params|tokens per day|tokens a day|tokens|users|stars|upvotes|GPU hours|hours|minutes|min|days|weeks|teams|repositories|integrations|voices|tasks|utterances|images|agents|technologies|monthly calls|calls|H100s|problems";

const PATTERN = new RegExp(
  [
    String.raw`${NUM}\s?%(?:[pP]\b|\s?포인트)`,
    String.raw`${NUM}\s?%\+?`,
    String.raw`\$${NUM}${EN_SCALE}(?:\/month| per month| per day)?`,
    `${NUM}\\s?${KO_UNIT}`,
    String.raw`${NUM}\s?(?:GW|TB|GB|MB|ms)\b(?: of (?:V?RAM))?`,
    String.raw`${NUM}x(?= (?:faster|cheaper|more|better|smaller|larger|lower|higher))`,
    String.raw`${NUM}${EN_SCALE}\+?[ -](?:${EN_NOUN})\b`,
    String.raw`${NUM}min\b`,
  ]
    .map((p) => `(?:${p})`)
    .join("|"),
  "g",
);

/** 앞 글자에 붙은 숫자는 이름이나 범위의 일부다 (GB300, v7, 4.5, GPT-5, 10~20%) */
const GLUED_BEFORE = /[A-Za-z0-9가-힣._\-‑–−/#$]$|[~∼]\s?$/;
/** 낱말과 떨어져 숫자 바로 앞에 붙은 빼기표 — 값의 일부로 함께 보여 준다 (하이픈·U+2212·엔 대시) */
const MINUS_BEFORE = /(?:^|[\s(])([-−–])$/;
/** 뒤에 "전"이 오면 지난 시점을 말할 뿐이다 (2주 전) */
const AGO_AFTER = /^\s*(?:ago\b|전(?:[^가-힣]|$)|전에)/;
/** 이보다 적은 개수는 이야기의 핵심 숫자로 보지 않는다 (3개, 5명) */
const MIN_COUNT = 10;
const COUNT_UNIT = /^\d+\s?(?:명|건|개|곳|회)$/;

/** 괄호는 띄어 쓴 것만 끊는다 — "Kit(ADK)에서" 는 한 낱말이다 */
const CLAUSE_BREAK = /;\s*|\s\(|\)(?=[\s.,]|$)\s*|,\s+|\s[—–-]\s|(?<=지만|면서|했고|으며)\s+/g;
const CLAUSE_MAX = 72;

/** 앞뒤가 너무 길면 낱말 경계에서 자르고 … 를 붙인다 */
function trimSide(text: string, max: number, side: "start" | "end"): string {
  if (text.length <= max) return text;
  if (side === "start") {
    const tail = text.slice(-max);
    return `…${tail.slice(tail.indexOf(" ") + 1)}`;
  }
  const head = text.slice(0, max);
  const cut = head.lastIndexOf(" ");
  return `${cut > 0 ? head.slice(0, cut) : head}…`;
}

function clauseAround(sentence: string, start: number, end: number) {
  let from = 0;
  let to = sentence.length;
  if (sentence.length > CLAUSE_MAX) {
    for (const m of sentence.matchAll(CLAUSE_BREAK)) {
      const at = m.index + m[0].length;
      if (at <= start) from = at;
      else if (m.index >= end) {
        to = m.index;
        break;
      }
    }
  }
  const before = sentence.slice(from, start);
  const after = sentence.slice(end, to);
  const shortBefore = trimSide(before, 40, "start");
  const shortAfter = trimSide(after, 44, "end");
  return {
    before: shortBefore,
    after: shortAfter,
    whole: from === 0 && to === sentence.length && shortBefore === before && shortAfter === after,
  };
}

function toAmount(value: string): number {
  return Number(value.replace(/[^\d.]/g, "").replace(/\.$/, ""));
}

/**
 * 문장들에서 도판에 쓸 숫자를 찾는다.
 * context(제목 등)나 다른 문장이 내용을 부인·철회하면 모든 값이 plain 이 된다.
 */
export function findNumbers(sentences: string[], context = ""): NumberFact[] {
  const seen = new Set<string>();
  const retracted = isRetracted([context, ...sentences].join(" "));
  return sentences.flatMap((sentence, index) =>
    [...sentence.matchAll(PATTERN)].flatMap((m): NumberFact[] => {
      const sign = MINUS_BEFORE.exec(sentence.slice(0, m.index))?.[1] ?? "";
      const start = m.index - sign.length;
      const value = sign + m[0].trim();
      const end = start + value.length;
      const before = sentence.slice(0, start);
      const after = sentence.slice(end);
      const key = value.replace(/\s/g, "");
      if (seen.has(key) || GLUED_BEFORE.test(before) || AGO_AFTER.test(after)) return [];
      const amount = toAmount(value);
      if (COUNT_UNIT.test(value) && amount < MIN_COUNT) return [];
      seen.add(key);
      const kind = retracted ? "plain" : kindOf(value, before, after, amount);
      // 부정·계획 문장은 자르지 않는다 — 잘린 구절에서 "아니다"가 빠지면 뜻이 뒤집힌다
      const clause = isHedged(sentence) ? { before, after, whole: true } : clauseAround(sentence, start, end);
      return [{ value, amount, kind, ...clause, sentence: index }];
    }),
  );
}

/** 영어 원문에서 온 값의 둘레 낱말만 우리말로 바꾼다. 숫자와 단위 크기는 건드리지 않는다 */
const KOREAN_VALUE: [pattern: RegExp, korean: string][] = [
  [/^(?:more than|over|above)\s+(.+)$/i, "$1 넘게"],
  [/^up to\s+(.+)$/i, "최대 $1"],
  [/^(?:about|around|approximately)\s+(.+)$/i, "약 $1"],
  [/^~\s?(\d.*)$/, "약 $1"],
  // 토큰 값인지는 원문에 적혀 있을 때만 말한다
  [/^(\$[\d.,]+)\/MTok$/, "100만 토큰당 $1"],
  [/^(\$[\d.,]+)\/(?:million|1M)$/, "100만당 $1"],
  [/^([\d.,]+(?:-[\d.,]+)?)x$/, "$1배"],
  [/^(.+억) USD$/, "$1 달러"],
];
/** 숫자 하나 뒤에 붙은 영어 단위 */
const KOREAN_UNIT: Record<string, string> = {
  point: "점", percent: "%", second: "초", minute: "분", hour: "시간", h: "시간", day: "일", week: "주", month: "개월", year: "년",
  row: "행", comment: "개", token: "토큰", cent: "센트", user: "명", author: "명", task: "개",
};

export function koreanValue(value: string): string {
  const rule = KOREAN_VALUE.find(([pattern]) => pattern.test(value));
  if (rule) return rule[1].replace("$1", () => koreanValue(value.replace(rule[0], "$1")));
  const [, amount, word] = value.match(/^(\d[\d,.]*)[\s-]?([a-z]+)$/i) ?? [];
  const unit = word && (KOREAN_UNIT[word.toLowerCase()] ?? KOREAN_UNIT[word.toLowerCase().replace(/s$/, "")]);
  return unit ? `${amount}${unit}` : value;
}

/* ── 비교 막대용: 단위가 같은 값인지 ── */

const SCALE: Record<string, number> = {
  천: 1e3, 만: 1e4, 억: 1e8, 조: 1e12,
  k: 1e3, m: 1e6, b: 1e9, t: 1e12, million: 1e6, billion: 1e9, trillion: 1e12,
};

export interface Amount {
  n: number;
  unit: string;
}

/** "3억 달러" → { n: 3e8, unit: "달러" }. 숫자가 둘 이상이거나 없으면 null */
export function parseAmount(text: string): Amount | null {
  const m = text.trim().match(/^(\$|₩|€)?\s?(\d+(?:,\d{3})*(?:\.\d+)?)\s?(천|만|억|조|million\b|billion\b|trillion\b|[kKMBT](?![A-Za-z]))?\s?([^\d]*)$/);
  if (!m) return null;
  const n = Number(m[2].replaceAll(",", "")) * (m[3] ? SCALE[m[3].toLowerCase()] : 1);
  return Number.isFinite(n) ? { n, unit: `${m[1] ?? ""}${m[4].trim()}` } : null;
}

/** 모두 0보다 큰 같은 단위의 값이면 숫자 배열, 아니면 null (막대로 견줄 수 없다) */
export function comparableAmounts(values: string[]): number[] | null {
  const parsed = values.map(parseAmount);
  if (parsed.length < 2 || parsed.some((p) => !p || p.n <= 0 || p.unit !== parsed[0]?.unit)) return null;
  return parsed.map((p) => p!.n);
}
