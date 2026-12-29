/**
 * 연재 "AI 알고 쓰기"의 열세 편. 글마다 독자의 질문 하나에 답한다.
 * 순서와 주소는 굳힌 것이다. 편을 더하면 번호를 밀지 않고 맨 뒤에 붙인다(주소가 바뀌지 않게).
 */
export interface BasicsPart {
  /** 1부터 시작하는 순서 */
  part: number;
  slug: string;
  /** 그 편이 답하는 독자의 질문 */
  question: string;
}

export const AI_BASICS: readonly BasicsPart[] = [
  { part: 1, slug: "ai-basics-01-next-word", question: "챗봇은 어디서 답을 찾아오나요?" },
  { part: 2, slug: "ai-basics-02-tokens", question: "AI는 내 글을 몇 글자로 세나요?" },
  { part: 3, slug: "ai-basics-03-context-window", question: "왜 얘기가 길어지면 앞을 잊나요?" },
  { part: 4, slug: "ai-basics-04-ask-well", question: "뭐라고 써야 원하는 답이 나오나요?" },
  { part: 5, slug: "ai-basics-05-cutoff-and-search", question: "AI는 어제 일도 아나요?" },
  { part: 6, slug: "ai-basics-06-check-answers", question: "자신 있게 말하는데 믿어도 되나요?" },
  { part: 7, slug: "ai-basics-07-free-paid-limits", question: "무료로 써도 되나요, 한도는 왜 뜨나요?" },
  { part: 8, slug: "ai-basics-08-pick-a-model", question: "빠른 것과 깊이 생각하는 것, 뭘 고르나요?" },
  { part: 9, slug: "ai-basics-09-memory", question: "지난번 얘기를 어떻게 기억하나요?" },
  { part: 10, slug: "ai-basics-10-files-and-images", question: "사진이나 PDF를 올리면 정말 보나요?" },
  { part: 11, slug: "ai-basics-11-my-data", question: "내가 넣은 내용은 어디로 가나요?" },
  { part: 12, slug: "ai-basics-12-agents-and-approval", question: "대신 예약하고 결제한다는데 맡겨도 되나요?" },
  { part: 13, slug: "ai-basics-13-what-to-hand-over", question: "그래서 저는 어디에 쓰면 좋을까요?" },
];

/** 지도에서 한 줄로 묶어 보여 주는 네 구간 */
export const AI_BASICS_GROUPS: readonly { name: string; parts: readonly number[] }[] = [
  { name: "어떻게 답을 만드나", parts: [1, 2, 3] },
  { name: "잘 부탁하고 잘 확인하기", parts: [4, 5, 6] },
  { name: "돈과 고르기", parts: [7, 8] },
  { name: "내 정보와 맡기기", parts: [9, 10, 11, 12, 13] },
];

/** here = 지금 읽는 글, open = 공개된 다른 편, soon = 아직 없는 편 */
export type PartState = "here" | "open" | "soon";

export interface MapRow extends BasicsPart {
  state: PartState;
  /** 공개된 다른 편에만 있다 */
  href?: string;
}

export const SOON_LABEL = "준비 중";
export const HERE_LABEL = "지금 읽는 글";

/** 지도의 열세 줄. 공개된 편만 잇는다 */
export function mapRows(currentSlug: string, publishedSlugs: readonly string[]): MapRow[] {
  return AI_BASICS.map((one) => {
    if (one.slug === currentSlug) return { ...one, state: "here" };
    return publishedSlugs.includes(one.slug) ? { ...one, state: "open", href: `/blog/${one.slug}` } : { ...one, state: "soon" };
  });
}
