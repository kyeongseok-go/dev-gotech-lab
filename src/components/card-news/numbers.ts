/**
 * 카드 문장에서 도판에 쓸 숫자를 찾는다.
 * 원문에 적힌 표기를 그대로 돌려주고, 환산하거나 새 값을 계산하지 않는다.
 * 제품 이름·버전·날짜에 든 숫자(GPT-5.6, Qwen 27B, 2026년)는 뜻이 있는 양이 아니므로 뺀다.
 */

/** share: 전체 중 몫 · cut: 이전보다 줄어든 몫 · multiple: 기준의 N배 · plain: 크게만 보여 줄 값 */
export type NumberKind = "share" | "cut" | "multiple" | "plain";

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

/** 앞 글자에 붙은 숫자는 이름의 일부다 (GB300, v7, 4.5, GPT-5) */
const GLUED_BEFORE = /[A-Za-z0-9가-힣._\-‑/~#$]$/;
/** 뒤에 "전"이 오면 지난 시점을 말할 뿐이다 (2주 전) */
const AGO_AFTER = /^\s*(?:ago\b|전(?:[^가-힣]|$)|전에)/;
const RISE = /향상|증가|상승|개선|늘|빨라|빠른|높|초과|higher|faster|increase|improv|outperform|better|more\b/i;
const FALL = /줄|감소|절감|하락|급락|낮|인하|less|lower|fewer|cheaper|smaller|reduc|remov|cut\b|drop/i;
/** 늘었나 줄었나는 숫자 바로 옆 말로만 판단한다 (먼 구절의 말에 끌려가지 않게) */
const CUE_AFTER = 18;
const CUE_BEFORE = 16;
/** 이보다 적은 개수는 이야기의 핵심 숫자로 보지 않는다 (3개, 5명) */
const MIN_COUNT = 10;
const COUNT_UNIT = /^\d+\s?(?:명|건|개|곳|회)$/;

function kindOf(value: string, before: string, after: string, amount: number): NumberKind {
  const near = `${before.slice(-CUE_BEFORE)} ${after.slice(0, CUE_AFTER)}`;
  const falls = FALL.test(near);
  if (value.includes("%")) {
    if (amount <= 0 || amount > 100) return "plain";
    if (falls) return "cut";
    return RISE.test(near) ? "plain" : "share";
  }
  return /(배|x)$/.test(value) && amount > 1 && !falls ? "multiple" : "plain";
}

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

export function findNumbers(sentences: string[]): NumberFact[] {
  const seen = new Set<string>();
  return sentences.flatMap((sentence, index) =>
    [...sentence.matchAll(PATTERN)].flatMap((m): NumberFact[] => {
      const start = m.index;
      const value = m[0].trim();
      const end = start + value.length;
      const key = value.replace(/\s/g, "");
      if (seen.has(key) || GLUED_BEFORE.test(sentence.slice(0, start)) || AGO_AFTER.test(sentence.slice(end))) return [];
      const amount = toAmount(value);
      if (COUNT_UNIT.test(value) && amount < MIN_COUNT) return [];
      seen.add(key);
      const kind = kindOf(value, sentence.slice(0, start), sentence.slice(end), amount);
      return [{ value, amount, kind, ...clauseAround(sentence, start, end), sentence: index }];
    }),
  );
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
