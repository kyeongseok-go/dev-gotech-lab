/**
 * 글꼴 해설 글의 도판이 쓰는 글과 계산.
 * 실제로 색을 입히는 것은 글꼴 파일 안의 규칙이다. 여기의 stepsOf 는 그 규칙을 한 단계씩 풀어 보여 주기만 한다.
 */
export const FONT_FAMILY = "Sangtu Mark";
/** explainer-font.css 의 @font-face 와 같은 주소여야 한다 */
export const FONT_FILE = "/fonts/sangtu-mark/SangtuMark.woff2";
export const FONT_LICENSE = "/fonts/sangtu-mark/OFL.txt";

export interface Sample {
  name: string;
  text: string;
  /** 어디가 왜 물드는지. 색을 못 보는 사람에게도 결과를 알려 준다 */
  note: string;
  /** 상자를 좁혀 줄을 바꾼 채로 보여 줄지 */
  isNarrow: boolean;
}

export const SAMPLES: readonly Sample[] = [
  {
    name: "상투어 모음",
    // 표현이 줄 끝에서 갈라지면 설명과 달라지므로 320px 화면에도 들어가는 길이로 줄을 나눈다
    text: "이번 글에서는 다양한 방법을\n살펴보겠습니다. 이를 통해\n시간을 줄일 뿐만 아니라,\n글도 한 단계 더 나아집니다.",
    note: "‘다양한’, ‘살펴보겠습니다’, ‘이를 통해’, ‘뿐만 아니라’, ‘한 단계 더’가 물들어요.",
    isNarrow: false,
  },
  {
    name: "한 글자 차이",
    text: "이처럼 작은 글꼴\n고양이처럼 작은 글꼴\n\n이를 통해 배워요\n놀이를 통해 배워요\n\n다양한 색\n다양한데 비싼 색",
    note: "두 줄씩 짝이에요. 윗줄만 물들어요. 아랫줄은 앞이나 뒤에 한글이 더 붙어 있어서 다른 낱말로 봐요.",
    isNarrow: false,
  },
  {
    name: "줄이 바뀔 때",
    text: "사용자 또한 많아요.\n\n빠를 뿐만 아니라 가벼워요.",
    note: "글꼴이 틀리는 장면이에요. ‘사용자 또한’은 물들지 않아야 하는데, ‘또한’이 다음 줄로 내려가면 문장 첫머리로 착각해요. ‘뿐만 아니라’는 둘로 갈라져서 일부만 물들거나 아예 안 물들어요. ‘상자 좁히기’를 끄면 제대로 돌아와요.",
    isNarrow: true,
  },
];

export interface Word {
  id: "pass" | "after" | "before";
  text: string;
  /** 규칙이 찾는 표현 */
  phrase: string;
}

export const WORDS: readonly Word[] = [
  { id: "pass", text: "다양한 색", phrase: "다양한" },
  { id: "after", text: "다양한데", phrase: "다양한" },
  { id: "before", text: "고양이처럼", phrase: "이처럼" },
];

/** 도판이 그리는 여섯 장면과, 규칙에 걸렸을 때의 마지막 장면(plain) */
export type View = "code" | "outline" | "before" | "after" | "swap" | "color" | "plain";

export interface Step {
  view: View;
  title: string;
  body: string;
  /** 이 단계의 표 이름. 원문을 찾아볼 때 쓴다 */
  table: string;
  isStop?: boolean;
}

const isHangul = (char: string | undefined) => char !== undefined && /^[가-힣]$/.test(char);
const quoted = (chars: Iterable<string>, suffix = "") => [...chars].map((char) => `${char}${suffix}`).join(", ");

/** 표현이 시작하는 자리와 끝나는 자리(끝은 포함하지 않는다) */
export function spanOf({ text, phrase }: Word): readonly [number, number] {
  const from = text.indexOf(phrase);
  return [from, from + phrase.length];
}

const SIDES = {
  before: { title: "앞을 봐요", where: "앞에", edge: "줄이 시작되는 자리예요" },
  after: { title: "뒤를 봐요", where: "뒤에", edge: "줄이 끝나는 자리예요" },
} as const;

/** 표현의 앞이나 뒤를 보는 단계. 한글이 붙어 있으면 그만둔다 */
function lookStep(word: Word, side: keyof typeof SIDES): Step {
  const { title, where, edge } = SIDES[side];
  const [from, to] = spanOf(word);
  const neighbor = side === "before" ? word.text[from - 1] : word.text[to];
  const step = { view: side, title, table: "GSUB" };
  if (isHangul(neighbor)) {
    return { ...step, isStop: true, body: `‘${word.phrase}’ 바로 ${where} 한글 한 글자(‘${neighbor}’)가 붙어 있어요. 다른 낱말로 보고 여기서 그만둬요.` };
  }
  const seen = neighbor === undefined ? edge : "빈칸이 있어요";
  return { ...step, body: `‘${word.phrase}’ 바로 ${where} 한글이 없어요. ${seen}. 그러니 다음 줄로 가요.` };
}

/** 낱말 하나가 글자 번호에서 화면의 그림이 되기까지 */
export function stepsOf(word: Word): readonly Step[] {
  const start: Step[] = [
    { view: "code", title: "문서에는 번호가 있어요", table: "유니코드", body: "칸마다 적힌 것이 글자 번호예요. 문서는 그림이 아니라 이 번호를 저장해요." },
    { view: "outline", title: "번호를 모양으로 바꿔요", table: "cmap", body: "글꼴이 번호마다 짝지어 둔 윤곽을 꺼내요. 점과 점을 곡선으로 이은 그림이에요. 세로선 사이가 글자 하나가 차지하는 폭이에요." },
  ];
  const plain: Step = { view: "plain", title: "처음 모양 그대로 그려요", table: "glyf", body: "모양을 바꾸는 규칙까지 가지 못했어요. 그래서 색도 밑줄도 없이 본문색으로 남아요." };
  const before = lookStep(word, "before");
  if (before.isStop) return [...start, before, plain];
  const after = lookStep(word, "after");
  if (after.isStop) return [...start, before, after, plain];
  return [
    ...start, before, after,
    { view: "swap", title: "물든 모양으로 바꿔요", table: "GSUB", body: `${quoted(word.phrase)}의 모양을 ${quoted(word.phrase, ".hl")}로 바꿔요. 밑줄이 붙은 다른 모양이에요. 바뀐 것은 모양뿐이고 문서의 번호는 그대로예요.` },
    { view: "color", title: "색을 겹쳐 그려요", table: "COLR · CPAL", body: "순서표(COLR)대로 밑줄을 먼저, 글자를 그 위에 그려요. 색은 물감 통(CPAL)에서 꺼내요. 이제 화면에 보이는 모습이에요." },
  ];
}
