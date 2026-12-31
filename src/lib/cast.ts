import { FIELDS } from "@/lib/ai-map/fields";
import { fieldHref } from "@/lib/ai-map/view";

/** 이야기가 이어지는 곳. 맞는 글이 있으면 글, 없으면 도구 지도의 분야 */
export type CastTarget = { post: string } | { field: string } | { page: string; label: string };

export interface CastMember {
  id: string;
  name: string;
  /** 한 낱말로 줄인 역할 */
  role: string;
  /** 어떤 이야기를 맡는지 */
  line: string;
  target: CastTarget;
  image: { width: number; height: number; alt: string };
}

/** 설정은 그림과 함께 정한 배역표를 따른다. 캐릭터 하나가 늘 한 가지 주제만 맡는다 */
export const CAST: readonly CastMember[] = [
  {
    id: "gotechy", name: "고텍이", role: "진행",
    line: "모든 이야기를 열고 닫아요. 궁금한 기술을 먼저 뜯어보고 친구들을 불러요.",
    target: { page: "/about", label: "고텍이를 만든 사람" },
    image: { width: 332, height: 900, alt: "검은 재킷을 입고 청록에서 보라로 물든 노트북을 든 고텍이" },
  },
  {
    id: "agent", name: "네손이", role: "AI 에이전트",
    line: "팔이 네 개라 잔일을 한꺼번에 맡아요. 일을 대신 해 주는 AI 이야기에 나와요.",
    target: { post: "pickle-ai-agent-explained" },
    image: { width: 560, height: 493, alt: "네 팔에 휴대폰, 달력, 쇼핑백, 펜을 든 주황 상자 네손이" },
  },
  {
    id: "token", name: "토큰이", role: "토큰과 요금",
    line: "글 조각을 먹고 배가 불러요. 얼마나 드는지 따질 때 나와요.",
    target: { post: "do-more-agents-help-explained" },
    image: { width: 560, height: 532, alt: "색색 조각이 든 그릇을 안고 앉아 하나를 먹는 민트색 토큰이" },
  },
  {
    id: "bug", name: "버글이", role: "버그와 보안",
    line: "몰래 들어와 말썽을 부려요. 조심할 것과 막힌 곳을 이야기할 때 나와요.",
    target: { post: "agent-skill-safety-checklist" },
    image: { width: 440, height: 560, alt: "입에 손가락을 대고 살금살금 걷는 빨간 딱정벌레 버글이" },
  },
  {
    id: "weight", name: "묵직이", role: "크고 무거운 모델",
    line: "등에 메모리를 지고 다녀요. 내 컴퓨터에서 모델을 돌리는 이야기에 나와요.",
    target: { field: "local" },
    image: { width: 560, height: 526, alt: "메모리 등껍질을 메고 앉아 손을 흔드는 남색 곰 묵직이" },
  },
  {
    id: "open", name: "열이", role: "오픈소스",
    line: "가슴 문이 늘 열려 있어요. 누구나 가져다 고쳐 쓰는 도구를 소개해요.",
    target: { post: "skydive-computer-use-explained" },
    image: { width: 463, height: 560, alt: "열린 가슴에서 빨간 톱니바퀴를 꺼내 건네는 노란 여우 열이" },
  },
  {
    id: "spirit", name: "퐁이", role: "AI 안내",
    line: "노트북 화면에서 퐁 나와요. AI가 어떻게 움직이는지 풀어 줘요.",
    target: { post: "do-agent-skills-help-explained" },
    image: { width: 389, height: 560, alt: "노트북 화면에서 솟아올라 두 팔을 벌린 청록과 보라 빛방울 퐁이" },
  },
  {
    id: "kid", name: "아이", role: "말로 주고받는 AI",
    line: "말을 걸면 대답해요. 챗봇과 비서를 견줄 때 나와요.",
    target: { post: "pickle-muse-bird-compare" },
    image: { width: 358, height: 560, alt: "보랏빛 머리에 흰 재킷을 입고 손을 들어 이야기하는 아이" },
  },
  {
    // 그림은 몸과 머리 두 장이다(cast-section.tsx 의 MintPicture)
    id: "mint", name: "민트", role: "호기심 많은 사고뭉치 AI",
    line: "궁금하면 일단 눌러 봐요. AI가 벌인 엉뚱한 일과 소동을 이야기할 때 나와요.",
    target: { post: "ai-basics-06-check-answers" },
    image: { width: 477, height: 745, alt: "하얀 몸에 검은 화면 얼굴과 민트색 눈을 가진 로봇 민트" },
  },
];

export interface CastView extends Omit<CastMember, "target"> {
  link: { href: string; label: string };
}

/** 이어 줄 글이 정말 있는지 확인하고 주소와 제목을 붙인다. 글이 사라지면 빌드를 멈춘다 */
export function castViews(posts: readonly { slug: string; title: string }[]): CastView[] {
  return CAST.map(({ target, ...member }) => {
    if ("page" in target) return { ...member, link: { href: target.page, label: target.label } };
    if ("field" in target) {
      const field = FIELDS.find((f) => f.id === target.field);
      if (!field) throw new Error(`${member.name}: 도구 지도에 ${target.field} 분야가 없습니다`);
      return { ...member, link: { href: fieldHref(field.id), label: `도구 지도 · ${field.name}` } };
    }
    const post = posts.find((p) => p.slug === target.post);
    if (!post) throw new Error(`${member.name}: 공개된 글 ${target.post} 이(가) 없습니다`);
    return { ...member, link: { href: `/blog/${post.slug}`, label: post.title } };
  });
}
