import { FIELDS } from "@/lib/ai-map/fields";
import { pickViews } from "@/lib/ai-map/explorer";
import type { AiMap } from "@/lib/ai-map/types";
import { fieldHref, TIER_NAME } from "@/lib/ai-map/view";
import type { CardView } from "@/lib/card-news";
import { TRIALS } from "@/lib/skill-effect";

/** 첫 장면의 다섯 층에 실리는 내용. 전부 빌드할 때 저장소 자료에서 만든다 */
export interface LaptopCard {
  id: number;
  /** "12월 25일" */
  day: string;
  title: string;
  point: string;
  why: string;
  image: string | null;
  alt: string;
}
export interface LaptopJob {
  key: string;
  href: string;
  count: number;
  picks: { situation: string; tool: string; price: string }[];
}
export interface LaptopQuiz {
  total: number;
  helped: number;
  same: number;
  harmed: number;
  choices: number[];
  source: { label: string; href: string };
}
export interface LaptopRecord {
  big: string;
  small: [string, string];
  question: string;
  answer: string;
  title: string;
  href: string;
}
export interface LaptopMaker {
  engine: string;
  works: { label: string; text: string }[];
}
export interface LaptopData {
  cards: LaptopCard[];
  jobs: LaptopJob[];
  quiz: LaptopQuiz;
  records: LaptopRecord[];
  maker: LaptopMaker;
}

const dayLabel = (date: string) => {
  const [, month, day] = date.slice(0, 10).split("-").map(Number);
  return `${month}월 ${day}일`;
};

export const laptopCards = (cards: readonly CardView[], imageOf: (url: string) => string): LaptopCard[] =>
  cards.map((card) => {
    const point = card.points[0] ?? card.excerpt;
    return {
      id: card.id, day: dayLabel(card.created_at), title: card.title, point, why: card.why ?? point,
      image: card.image_url ? imageOf(card.image_url) : null, alt: card.image_alt,
    };
  });

/** 자판 여덟 개에 새길 짧은 이름. 도구 수와 고르는 법은 지도에서 가져온다 */
const JOB_KEYS = [
  ["코딩", "coding"], ["영상", "video"], ["그림", "image"], ["목소리", "audio"],
  ["화면", "design"], ["비서", "assistant"], ["자동화", "automation"], ["내 PC", "local"],
] as const;
export const PICKS_PER_JOB = 3;

export function laptopJobs(map: AiMap): LaptopJob[] {
  return JOB_KEYS.flatMap(([key, id]) => {
    const field = map.fields.find((f) => f.id === id);
    if (!field) return [];
    const tierOf = (tool: string) => map.fields.flatMap((f) => f.tools).find((t) => t.id === tool)?.price.tier ?? "unknown";
    const picks = pickViews(map, field).slice(0, PICKS_PER_JOB).map((p) => ({ situation: p.situation, tool: p.tool.name, price: TIER_NAME[tierOf(p.tool.id)] }));
    return [{ key, href: fieldHref(id), count: field.tools.length, picks }];
  });
}
/** 자판 이름이 가리키는 분야가 지도에 모두 있는지 시험에서 본다 */
export const JOB_FIELDS = JOB_KEYS.map(([, id]) => id).filter((id) => FIELDS.some((f) => f.id === id));

/** 함께 고르게 할 틀린 답 */
const WRONG_GUESSES = [71, 38] as const;

export function laptopQuiz(): LaptopQuiz {
  const trial = TRIALS.find((t) => t.id === "bench");
  const verdict = trial?.views.find((v) => v.id === "verdict");
  if (!trial || !verdict || verdict.bars.length !== 3) throw new Error("스킬 실험 자료(bench/verdict)의 모양이 달라졌습니다");
  const [helped, same, harmed] = verdict.bars.map((b) => b.value);
  return { total: helped + same + harmed, helped, same, harmed, choices: [...WRONG_GUESSES, helped], source: trial.source };
}

/** 배터리 세 칸. 숫자와 사연은 모두 그 글에 적힌 것이고, e2e/home-laptop.spec.ts 가 본문과 맞춰 본다 */
export const RECORDS = [
  {
    slug: "logo-debugging-rabbit-hole", big: "4시간", small: ["로고 하나", "바꾸는 데"],
    question: "고쳤는데 화면이 그대로다",
    answer: "파일이 맞다면 개발 서버부터 껐다 켜 보세요. 30초면 되는 확인을 저는 4시간을 헤맨 끝에야 해 봤습니다.",
  },
  {
    slug: "workmate-dev-story", big: "87개", small: ["메시지에서", "끊긴 답"],
    question: "AI가 준 데이터가 잘린다",
    answer: "메시지 87개짜리 채팅방을 요약하다 JSON이 끊겼습니다. 잘린 뒤에도 앞부분을 살리는 코드를 넣었습니다.",
  },
  {
    slug: "safeshare-dev-story", big: "0원", small: ["파일 공유", "서버비"],
    question: "파일 전송 요금이 걱정된다",
    answer: "내려받는 양에 요금을 매기지 않는 저장소를 골라, 서버비 0원으로 PDF 공유 서비스를 만들었습니다.",
  },
] as const;

export function laptopRecords(posts: readonly { slug: string; title: string }[]): LaptopRecord[] {
  return RECORDS.map(({ slug, small, ...record }) => {
    const post = posts.find((p) => p.slug === slug);
    if (!post) throw new Error(`첫 장면의 배터리가 가리키는 글 ${slug} 이(가) 없습니다`);
    return { ...record, small: [...small], title: post.title, href: `/blog/${slug}` };
  });
}

const SERVICES = ["park-mate", "safe-share", "work-mate"] as const;
const AUTOMATION = "youtube-short-automation";
/** "ParkMate: 멀티소스 주차 검색" → "ParkMate" */
const shortTitle = (title: string) => title.split(/:\s/)[0];

/** 65 → "5년 5개월" */
export const monthsLabel = (months: number) => [[Math.floor(months / 12), "년"], [months % 12, "개월"]].filter(([n]) => n).map(([n, unit]) => `${n}${unit}`).join(" ");

export function laptopMaker(projects: readonly { slug: string; title: string }[], engineMonths: number): LaptopMaker {
  const nameOf = (slug: string) => {
    const project = projects.find((p) => p.slug === slug);
    return project ? [shortTitle(project.title)] : [];
  };
  const works = [
    { label: "엔진", text: "각주·미주 등 문서 기능 9개 단독 개발" },
    { label: "서비스", text: SERVICES.flatMap(nameOf).join(", ") },
    { label: "자동화", text: nameOf(AUTOMATION).join("") },
  ];
  return { engine: monthsLabel(engineMonths), works: works.filter((w) => w.text) };
}
