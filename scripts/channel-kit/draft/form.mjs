/** 모델이 채우는 초안의 꼴. 줄마다 사실 이름(from)을 달고, 사실은 글의 문장 번호(at)를 단다. */

const TEXT = { type: "string" };
const obj = (fields) => ({ type: "object", properties: fields, required: Object.keys(fields), additionalProperties: false });
const many = (of) => ({ type: "array", items: of });
const LINE = obj({ text: TEXT, from: many(TEXT) });
const FACT = obj({ id: TEXT, text: TEXT, at: many({ type: "integer" }) });
const CARD = obj({ title: LINE, body: LINE, note: { anyOf: [LINE, { type: "null" }] }, art: TEXT });
const PARAGRAPHS = many(many(LINE));

export const FORM = obj({
  impossible: TEXT, headline: LINE, facts: many(FACT), scene_cards: many(CARD), screen_cards: many(CARD), caption: PARAGRAPHS, threads_link: PARAGRAPHS, threads_images: PARAGRAPHS,
  sheets: many(obj({ title: LINE, rows: many(obj({ label: LINE, text: LINE })) })),
  naver: obj({ title: LINE, intro: many(LINE), sections: many(obj({ heading: LINE, text: PARAGRAPHS, figure: obj({ title: LINE, points: many(LINE) }) })), closing: obj({ heading: LINE, text: many(LINE) }) }),
  youtube: obj({ title: LINE, description: PARAGRAPHS }), tags: many(TEXT),
});
export const FIX_FORM = obj({ facts: many(FACT), lines: many(obj({ line: { type: "integer" }, text: TEXT, from: many(TEXT), at: many({ type: "integer" }) })) });

/** 자리마다의 가장 긴 글자 수와 '~해요'로 끝나는 한 문장이어야 하는지. 쓰는 쪽에는 이보다 짧게 청한다 */
export const KINDS = {
  headline: { max: 70, isSentence: true }, fact: { max: 100, isSentence: true }, say: { max: 100, isSentence: true },
  cardTitle: { max: 28 }, cardBody: { max: 66, isSentence: true }, cardNote: { max: 56, isSentence: true },
  sheetTitle: { max: 24 }, rowLabel: { max: 18 }, rowText: { max: 44 }, figureTitle: { max: 24 }, figurePoint: { max: 36 }, heading: { max: 36 }, title: { max: 60 },
};
/** 채널 규격과 읽기 좋은 양에서 정한 가장 적은 수와 많은 수 */
export const COUNTS = { facts: [6, 18], cards: [5, 8], caption: [3, 9], threads: [2, 7], sheets: [2, 2], rows: [2, 4], sections: [3, 3], sectionText: [2, 6], points: [2, 3], intro: [2, 4], closing: [1, 4], description: [2, 6], tags: [3, 6] };
/** 한 사람이 이어 읽는 단위. 검토도 이 단위로 나눠 부른다 */
export const POSTS = { facts: ["headline", "facts", "caption", "youtube"], cards: ["scene_cards", "screen_cards"], posts: ["threads_link", "threads_images", "sheets", "naver"] };

const cardLines = (cards, key, name) =>
  cards.flatMap((card, i) => ["title", "body", "note"].filter((part) => card?.[part]).map((part) => ({ path: `${key}.${i}.${part}`, kind: { title: "cardTitle", body: "cardBody", note: "cardNote" }[part], place: `${name} ${i + 1}번 카드 ${{ title: "제목", body: "본문", note: "덧붙임" }[part]}` })));
const paragraphLines = (paragraphs, key, name) => paragraphs.flatMap((lines, p) => lines.map((_, i) => ({ path: `${key}.${p}.${i}`, kind: "say", place: `${name} ${p + 1}문단` })));
const listLines = (lines, key, kind, name) => lines.map((_, i) => ({ path: `${key}.${i}`, kind, place: name }));

export const get = (draft, path) => path.split(".").reduce((spot, key) => spot?.[key], draft);
/** 원래 것을 바꾸지 않고 한 자리만 바꾼 새 초안 */
export function withValue(value, path, next) {
  const [key, ...rest] = Array.isArray(path) ? path : path.split(".");
  const inner = rest.length ? withValue(value[key], rest, next) : next;
  return Array.isArray(value) ? value.map((v, i) => (i === Number(key) ? inner : v)) : { ...value, [key]: inner };
}

/** 초안의 모든 줄을 읽는 차례대로. path 는 자리, kind 는 자리의 종류, place 는 사람에게 보이는 이름 */
export function linesIn(d) {
  const spots = [
    { path: "headline", kind: "headline", place: "한 줄 요약" },
    ...d.facts.map((_, i) => ({ path: `facts.${i}`, kind: "fact", place: "사실" })),
    ...paragraphLines(d.caption, "caption", "인스타그램 캡션"),
    { path: "youtube.title", kind: "title", place: "유튜브 제목" }, ...paragraphLines(d.youtube.description, "youtube.description", "유튜브 설명"),
    ...cardLines(d.scene_cards, "scene_cards", "인스타그램 가안"), ...cardLines(d.screen_cards, "screen_cards", "인스타그램 나안"),
    ...paragraphLines(d.threads_link, "threads_link", "쓰레드 링크 글"), ...paragraphLines(d.threads_images, "threads_images", "쓰레드 그림 글"),
    ...d.sheets.flatMap((s, i) => [{ path: `sheets.${i}.title`, kind: "sheetTitle", place: `쓰레드 그림 ${i + 1} 제목` }, ...s.rows.flatMap((_, r) => [["label", "rowLabel", "이름표"], ["text", "rowText", "내용"]].map(([part, kind, name]) => ({ path: `sheets.${i}.rows.${r}.${part}`, kind, place: `쓰레드 그림 ${i + 1}의 ${r + 1}번째 칸 ${name}` })))]),
    { path: "naver.title", kind: "title", place: "네이버 제목" }, ...listLines(d.naver.intro, "naver.intro", "say", "네이버 첫머리"),
    ...d.naver.sections.flatMap((s, i) => {
      const key = `naver.sections.${i}`;
      return [{ path: `${key}.heading`, kind: "heading", place: `네이버 ${i + 1}번 소제목` }, { path: `${key}.figure.title`, kind: "figureTitle", place: `네이버 그림 ${i + 1} 제목` }, ...listLines(s.figure.points, `${key}.figure.points`, "figurePoint", `네이버 그림 ${i + 1} 안의 글`), ...paragraphLines(s.text, `${key}.text`, `네이버 ${i + 1}번 본문`)];
    }),
    { path: "naver.closing.heading", kind: "heading", place: "네이버 마지막 소제목" }, ...listLines(d.naver.closing.text, "naver.closing.text", "say", "네이버 마무리"),
  ];
  return spots.map((spot) => ({ ...spot, ...get(d, spot.path) })).filter((line) => !line.guide);
}

const isLine = (v) => typeof v?.text === "string" && v.text.trim() !== "" && Array.isArray(v.from) && v.from.every((id) => typeof id === "string");
const isFact = (v) => typeof v?.text === "string" && v.text.trim() !== "" && typeof v.id === "string" && v.id !== "" && Array.isArray(v.at) && v.at.every(Number.isInteger);
const isCard = (v) => isLine(v?.title) && isLine(v.body) && (v.note === null || isLine(v.note)) && typeof v.art === "string";

/** 수가 맞고 모두 제대로 된 것인지 */
const list = (value, name, [min, max], isRight = isLine) => {
  if (!Array.isArray(value) || !value.every(isRight)) return [`${name}: 비었거나 형식이 다른 것이 있습니다`];
  return value.length < min || value.length > max ? [`${name}: ${value.length}개입니다. ${min}~${max}개여야 합니다`] : [];
};
const paragraphs = (value, name, count) => (Array.isArray(value) && value.every((p) => Array.isArray(p) && p.length) ? list(value.flat(), name, count) : [`${name}: 문단의 묶음이 아닙니다`]);
const one = (value, name) => (isLine(value) ? [] : [`${name}: 비었거나 형식이 다릅니다`]);

/** 꼴과 수. 뜻은 보지 않는다. 비어 있어야 다른 검사를 할 수 있다 */
export function shapeProblems(d) {
  const ids = Array.isArray(d.facts) ? d.facts.map((f) => f?.id) : [];
  const { naver, youtube } = d;
  return [
    ...one(d.headline, "headline"), ...list(d.facts, "facts", COUNTS.facts, isFact), ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `facts: 사실 이름이 겹칩니다: ${id}`),
    ...["scene_cards", "screen_cards"].flatMap((key) => list(d[key], key, COUNTS.cards, isCard)),
    ...paragraphs(d.caption, "caption", COUNTS.caption), ...["threads_link", "threads_images"].flatMap((key) => paragraphs(d[key], key, COUNTS.threads)),
    ...list(d.sheets, "sheets", COUNTS.sheets, (s) => isLine(s?.title)), ...[d.sheets].flat().flatMap((s, i) => list(s?.rows, `sheets.${i}.rows`, COUNTS.rows, (r) => isLine(r?.label) && isLine(r.text))),
    ...one(naver?.title, "naver.title"), ...list(naver?.intro, "naver.intro", COUNTS.intro), ...list(naver?.sections, "naver.sections", COUNTS.sections, (s) => isLine(s?.heading) && isLine(s.figure?.title)),
    ...[naver?.sections].flat().flatMap((s, i) => [...paragraphs(s?.text, `naver.sections.${i}.text`, COUNTS.sectionText), ...list(s?.figure?.points, `naver.sections.${i}.figure.points`, COUNTS.points)]),
    ...one(naver?.closing?.heading, "naver.closing.heading"), ...list(naver?.closing?.text, "naver.closing.text", COUNTS.closing),
    ...one(youtube?.title, "youtube.title"), ...paragraphs(youtube?.description, "youtube.description", COUNTS.description), ...list(d.tags, "tags", COUNTS.tags, (t) => typeof t === "string"),
  ];
}

/** 제목 없이는 그릴 수 없는 정리 그림과 마지막 소제목에는, 걸린 제목 대신 아무 사실도 말하지 않는 안내 제목을 단다 */
const guide = (text) => ({ text, from: [], guide: true });
const SUMMED = guide("한눈에 정리하면");
const KEPT = guide("알아 두면 좋은 점");

/** 줄들을 뺀 새 초안과, 뺄 수 없어 생긴 문제. 카드의 제목이나 본문이 빠지면 카드를, 이름표가 빠지면 그 칸을 통째로 뺀다 */
export function without(draft, paths) {
  const marked = paths.reduce((d, path) => withValue(d, path, null), draft);
  const lines = (l) => l.filter(Boolean);
  const texts = (value) => value.map(lines).filter((p) => p.length);
  const cards = (value) => value.filter((c) => c.title && c.body);
  const used = new Set(linesIn({ ...marked, facts: [] }).flatMap((l) => l.from ?? []));
  const next = {
    ...marked,
    facts: lines(marked.facts), scene_cards: cards(marked.scene_cards), screen_cards: cards(marked.screen_cards), caption: texts(marked.caption), threads_link: texts(marked.threads_link), threads_images: texts(marked.threads_images),
    sheets: marked.sheets.map((s) => ({ title: s.title ?? SUMMED, rows: s.rows.filter((r) => r.label && r.text) })),
    naver: { ...marked.naver, intro: lines(marked.naver.intro), closing: { heading: marked.naver.closing.heading ?? KEPT, text: lines(marked.naver.closing.text) }, sections: marked.naver.sections.map((s) => ({ ...s, text: texts(s.text), figure: { title: s.figure.title ?? SUMMED, points: lines(s.figure.points) } })) },
    youtube: { ...marked.youtube, description: texts(marked.youtube.description) },
  };
  const covers = ["scene_cards", "screen_cards"].filter((key) => !marked[key][0].title || !marked[key][0].body).map((key) => `${key}: 첫 카드를 뺄 수 없습니다`);
  const facts = draft.facts.filter((f, i) => !marked.facts[i] && used.has(f.id)).map((f) => `facts: 다른 줄이 기대는 사실을 뺄 수 없습니다: ${f.text}`);
  return { draft: next, problems: [...covers, ...facts, ...shapeProblems(next)] };
}
