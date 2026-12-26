/** 통과한 초안을 채널 묶음이 읽는 원본 JSON 으로 옮긴다. 사실이 아닌 안내 문장은 모델이 아니라 여기서 정한다. */

/** 제목 한 줄의 글자 수. 글이 짧은 카드는 줄을 더 짧게 나눠 크게 쓴다 */
const TITLE_LINE = { small: 13, big: 9 };
const BIG_BODY = 45;
const guide = (text) => ({ text, guide: true });

/** 긴 제목을 길이가 비슷한 두세 줄로 나눈다 */
export function wrapped(text, size = "small") {
  if (text.length <= TITLE_LINE[size]) return text;
  const count = Math.ceil(text.length / TITLE_LINE[size]);
  const goal = text.length / count;
  return text.split(" ").reduce((lines, word) => {
    const last = lines.at(-1);
    const isFull = last && lines.length < count && Math.abs(last.length - goal) <= Math.abs(last.length + 1 + word.length - goal);
    return !last || isFull ? [...lines, word] : [...lines.slice(0, -1), `${last} ${word}`];
  }, []).join("\n");
}
const titled = (line, size) => ({ ...line, text: wrapped(line.text, size) });

function cardsOf(cards) {
  const sizeOf = ({ body, note }) => (!note && body.text.length <= BIG_BODY ? "big" : "small");
  return cards.map(({ title, body, note, art }, i) => ({ size: sizeOf({ body, note }), title: titled(title, sizeOf({ body, note })), body, ...(note ? { note } : {}), ...(i === cards.length - 1 ? { end: guide("전체 글은 프로필 링크에 있어요") } : {}), art }));
}

/** 그림을 볼 수 없는 사람에게 읽어 줄 글. 그림 안의 줄을 이어 만든다 */
const altOf = ({ title, points }) => ({ text: [title, ...points].map((l) => l.text.replace(/[.!]$/, "")).join(". "), from: [...new Set([title, ...points].flatMap((l) => l.from))] });

export function assemble(draft, material, { slug, checks }) {
  const quoteOf = (at) => (at.length === 1 ? material.lines[at[0] - 1] : at.map((n) => material.lines[n - 1]));
  const facts = new Map(draft.facts.map((f) => [f.id, f]));
  const set = (id, name, cards) => ({ id, name, has_ai_image: false, cards: cardsOf(cards), caption: [...draft.caption, [guide("전체 글은 프로필 링크에 있어요.")]], tags: draft.tags });
  const { naver, youtube } = draft;
  return {
    schema: 1, id: slug, made_by: "auto", source: { name: "GoTechy", slug, title: material.title, key: material.key }, ...(checks ? { checks } : {}),
    headline: { text: draft.headline.text, quote: quoteOf([...new Set(draft.headline.from.flatMap((id) => facts.get(id).at))].sort((a, b) => a - b)) },
    facts: draft.facts.map(({ id, text, at }) => ({ id, text, quote: quoteOf(at) })),
    instagram: [set("scene", "가안: 핵심을 하나씩", draft.scene_cards), set("screen", "나안: 차례를 따라가기", draft.screen_cards)],
    threads: { link: { text: draft.threads_link }, images: { text: draft.threads_images, sheets: draft.sheets.map((s) => ({ ...s, title: titled(s.title) })) } },
    naver: {
      title: naver.title, intro: naver.intro,
      sections: naver.sections.map(({ heading, text, figure }, i) => ({ heading: { ...heading, text: `${i + 1}. ${heading.text}` }, figure: `n${i + 1}`, alt: altOf(figure), text })),
      start: { heading: naver.closing.heading, text: [naver.closing.text] }, link_top: guide("자세한 내용은 원문에 있어요:"), link_end: guide("원문은 여기에서 읽을 수 있어요:"),
      figures: Object.fromEntries(naver.sections.map(({ figure }, i) => [`n${i + 1}`, { ...figure, title: titled(figure.title) }])), tags: draft.tags,
    },
    youtube: { title: youtube.title, description: [...youtube.description, [guide("자세한 글은 채널 프로필의 블로그 링크에서 볼 수 있어요.")]], tags: draft.tags },
  };
}
