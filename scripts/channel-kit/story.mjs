/** 채널에 묶이지 않는 원본 JSON 을 읽고, 모든 문장에 원문 근거가 있는지 확인한다. 꼴은 README.md 에 적어 두었다. */

export class KitError extends Error {
  constructor(problems) {
    super(problems.map((p) => `- ${p}`).join("\n"));
    this.name = "KitError";
    this.problems = problems;
  }
}

/** 굵은 글씨와 링크 기호를 떼고 빈칸을 하나로 줄인다. 원문과 근거를 같은 꼴로 만들어 견준다 */
export const plain = (text) => text.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();

const HYPE = /충격|역대급|미쳤|무조건|완벽|소름|대박|혁명|최초|100%/;
const EXPERIENCE = /써\s?봤|써\s?보니|써\s?봐서|해\s?보니|느꼈|체감/;
const FORMAL = /[가-힣]다[.!]|니다$|[가-힣]까\?/m;
const numbers = (text) => text.match(/\d+(?:\.\d+)?/g) ?? [];
const latin = (text) => text.match(/[A-Za-z][A-Za-z.-]*[A-Za-z]/g) ?? [];

/** 글과 근거가 짝지어진 줄인지. text 만 있고 from 도 guide 도 없는 것도 줄로 보아 검사에서 걸리게 한다 */
const isLine = (value) => typeof value?.text === "string";

/** 안에 든 줄을 있는 자리와 함께 모두 꺼낸다 */
export function linesOf(value, where = "") {
  if (Array.isArray(value)) return value.flatMap((v, i) => linesOf(v, `${where}[${i}]`));
  if (!value || typeof value !== "object") return [];
  if (isLine(value)) return [{ ...value, where }];
  return Object.entries(value).flatMap(([key, v]) => linesOf(v, where ? `${where}.${key}` : key));
}

function factProblems(story, article) {
  const body = plain(article);
  const ids = story.facts.map((f) => f.id);
  return [
    ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `사실 이름이 겹칩니다: ${id}`),
    ...[{ id: "headline", ...story.headline }, ...story.facts].flatMap((fact) => [
      ...(fact.quote?.trim() ? [] : [`${fact.id}: 근거 문장이 비어 있습니다`]),
      ...[fact.quote, fact.about].filter(Boolean).filter((q) => !body.includes(plain(q))).map((q) => `${fact.id}: 원문에 없는 근거입니다: ${q.slice(0, 60)}`),
    ]),
  ];
}

/** 숫자와 영문 이름은 근거에 있는 것만 쓸 수 있다. 뜻까지는 기계가 보지 못하므로 사람이 sources.json 으로 견준다 */
function lineProblems(line, facts, known) {
  const at = `${line.where} "${line.text.replace(/\n/g, " ").slice(0, 40)}"`;
  const tone = [
    ...(HYPE.test(line.text) ? [`${at}: 과장하는 말이 있습니다`] : []),
    ...(EXPERIENCE.test(line.text) ? [`${at}: 직접 써 본 것처럼 읽히는 말이 있습니다`] : []),
    ...(FORMAL.test(line.text.replace(/까요\?/g, "")) ? [`${at}: '~해요'체가 아닙니다`] : []),
  ];
  if (line.guide) return [...tone, ...(numbers(line.text).length || latin(line.text).some((w) => !known.has(w)) ? [`${at}: 안내 문장에는 숫자나 제품 이름을 쓸 수 없습니다`] : [])];
  if (!line.from?.length) return [...tone, `${at}: 근거가 없습니다`];
  const missing = line.from.filter((id) => !facts.has(id));
  if (missing.length) return [...tone, `${at}: 없는 사실을 가리킵니다: ${missing.join(", ")}`];
  const evidence = line.from.map((id) => `${facts.get(id).quote} ${facts.get(id).about ?? ""}`).join(" ");
  const has = { number: new Set(numbers(evidence)), name: new Set(latin(evidence)) };
  // 소제목 앞의 차례 숫자("1. ")는 사실이 아니다
  const said = line.where.endsWith(".heading") ? line.text.replace(/^\d+\. /, "") : line.text;
  return [
    ...tone,
    ...numbers(said).filter((n) => !has.number.has(n)).map((n) => `${at}: 근거에 없는 숫자입니다: ${n}`),
    ...latin(said).filter((w) => !has.name.has(w) && !known.has(w)).map((w) => `${at}: 근거에 없는 이름입니다: ${w}`),
  ];
}

const CHANNELS = ["instagram", "threads", "naver", "youtube"];
export const factMap = (story) => new Map(story.facts.map((f) => [f.id, f]));

export function storyProblems(story, article) {
  const facts = factMap(story);
  const known = new Set(["AI", "Esc"]);
  const channels = CHANNELS.flatMap((name) => linesOf(story[name], name));
  return [
    ...(story.schema === 1 ? [] : ["schema 는 1 이어야 합니다"]),
    ...factProblems(story, article),
    ...story.facts.flatMap((f) => lineProblems({ text: f.text, from: [f.id], where: `facts.${f.id}` }, facts, known)),
    ...channels.flatMap((line) => lineProblems(line, facts, known)),
  ];
}

/** 채널에 나가는 문장마다 원문 근거를 붙인 표. 안내 문장은 근거 대신 안내라고 적는다 */
export function sourcesOf(story, url) {
  const facts = factMap(story);
  return {
    source: { ...story.source, url },
    lines: CHANNELS.flatMap((name) => linesOf(story[name], name)).map(({ where, text, from, guide }) => ({
      where,
      text: text.replace(/\n/g, " "),
      ...(guide ? { guide: true } : { quotes: from.map((id) => ({ id, quote: plain(facts.get(id).quote) })) }),
    })),
  };
}

/** 문단(줄의 묶음)들을 붙여 넣을 글로 만든다 */
export const prose = (paragraphs) => paragraphs.map((lines) => lines.map((l) => l.text).join(" ")).join("\n\n");
