import { FIELDS, type FieldName } from "./fields";

/** 분야와 그 분야를 다룬 글 한 편의 짝 */
export interface PostLink {
  slug: string;
  /** 왜 읽는지 한 줄. 글 본문에서 확인되는 내용만 적는다 */
  why: string;
  /** 이 글이 다룬 그 분야의 도구 id. 지도에 없는 도구를 다뤘으면 비운다 */
  tools?: readonly string[];
}

export type PostLinks = Readonly<Record<string, readonly PostLink[]>>;

/**
 * 분야마다 이어 줄 글. 적은 순서대로 보이고, 글 끝에서 분야로 가는 길도 이 목록에서 나온다.
 * 지도에 있는 도구를 다루거나 그 분야의 질문에 바로 답하는 글만 적는다. 맞는 글이 없는 분야는 적지 않는다.
 * 없는 글, 초안, 없는 분야나 도구를 적으면 `next build` 가 멈춘다.
 */
export const POST_LINKS: PostLinks = {
  coding: [
    { slug: "how-much-ai-code-to-review", tools: ["claude-code"], why: "에이전트가 쓴 코드를 어디까지 볼지, 위험에 따라 사람을 0명, 1명, 2명으로 나누는 Claude Code 팀의 기준을 볼 수 있어요." },
    { slug: "do-more-agents-help-explained", tools: ["claude-code", "codex"], why: "하위 에이전트를 쓰게 한 코딩 비교 네 번에서 시간은 두 번 줄고 두 번 늘었는데, 비용은 네 번 모두 늘었어요." },
    { slug: "my-ai-dev-environment", tools: ["claude-code"], why: "Claude Code에 에이전트, 스킬, 훅, 룰을 얹어 매일 쓰는 방법이에요." },
    { slug: "building-with-claude-day0-day1", tools: ["claude-code"], why: "홈페이지를 처음 만들 때 Claude Code에 넣은 프롬프트와 CLAUDE.md를 나눈 방법이 있어요." },
    { slug: "logo-debugging-rabbit-hole", tools: ["claude-code"], why: "30분이면 될 일이 4시간 걸린 까닭과, 에이전트가 헤맬 때 먼저 확인할 것을 적었어요." },
  ],
  skills: [
    { slug: "agent-skill-safety-checklist", tools: ["skills-sh", "vercel-agent-skills"], why: "인기 순위에 악성 스킬이 올랐던 일과, 내가 깐 스킬의 출처를 확인하는 명령, 깔기 전에 볼 순서를 정리했어요." },
    { slug: "do-agent-skills-help-explained", why: "공개 스킬 98개 가운데 92개는 뚜렷한 차이가 없었어요. 내 스킬이 열리는지, 도움이 되는지 확인하는 방법도 있어요." },
    { slug: "trending-agent-skills-hands-on", why: "별이 많은 스킬 셋을 빈 폴더에 깔아 같은 주문을 스킬 없이, 스킬과 함께 돌렸어요. 달라진 화면과 두 배쯤 든 비용, 따라 하는 명령이 있어요." },
    { slug: "karpathy-wiki-series-04-slash-commands", why: "SKILL.md 파일로 /ingest, /query, /lint를 직접 만든 과정이에요." },
    { slug: "my-ai-dev-environment", tools: ["ecc"], why: "ECC에 무엇이 들어 있는지, 그중 자주 쓰는 에이전트와 훅은 무엇인지 볼 수 있어요." },
  ],
  assistant: [
    { slug: "pickle-muse-bird-compare", tools: ["pickle", "muse", "naver-bird"], why: "셋을 써 보고 맡길 일을 나눴어요. 가격, 결제 전에 묻는 방식, 기록 지우는 메뉴를 나란히 볼 수 있어요." },
    { slug: "pickle-ai-agent-explained", tools: ["pickle"], why: "피클에 일을 맡기면 카드 번호와 대화가 누구에게 보이는지 공식 문서로 확인했어요." },
  ],
  computer: [
    { slug: "skydive-computer-use-explained", tools: ["openai-skydive", "freefall", "opensky", "deskdive"], why: "화면을 보고 클릭하는 과정을 단계마다 풀고, 네 프로그램의 비용과 지원하는 운영체제, 승인 창의 한계를 견줬어요." },
  ],
  video: [
    { slug: "cinetic-vs-hyperframes-shorts", tools: ["cinetic", "hyperframes"], why: "같은 대본으로 25초 쇼츠를 한 편씩 만들게 했어요. 걸린 시간과 막힌 곳, 어느 쪽을 언제 쓸지 볼 수 있어요." },
    { slug: "youtube-shorts-automation-pipeline", why: "대본, 나레이션, 자막, 이미지를 이어 쇼츠를 만드는 과정이에요. 단계마다 고른 도구와 그 까닭이 있어요." },
  ],
  audio: [
    { slug: "tinyasr-korean-in-browser-explained", why: "소리를 서버로 보내지 않고 브라우저에서 받아쓰는 모델이에요. 조용할 때와 시끄러울 때 한국어를 얼마나 틀리는지 쟀어요." },
    { slug: "youtube-shorts-automation-pipeline", tools: ["elevenlabs"], why: "한국어 나레이션에 ElevenLabs를 고른 까닭과, 키가 없을 때 대신 쓰는 도구를 적었어요." },
  ],
  model: [
    { slug: "opus-5-6-3d-builds-explained", tools: ["claude"], why: "Claude Opus 5.6의 공식 시연과 점수에 붙은 조건, 경쟁 모델이나 앞 세대보다 낮았던 항목을 볼 수 있어요." },
    { slug: "parkmate-dev-story", tools: ["claude"], why: "주차 리뷰를 분석하는 데 Claude Haiku를 고른 까닭과 한 달 비용 계산이 있어요." },
    { slug: "workmate-dev-story", tools: ["claude"], why: "한 모델이 계속 과부하로 답할 때 다른 모델로 넘기는 코드와, 잘린 답을 살리는 방법이 있어요." },
  ],
  local: [
    { slug: "tinyasr-korean-in-browser-explained", why: "38MB짜리 공개 모델을 브라우저에서 돌렸어요. 인터넷 없이 되는 조건과, 앱에 넣기 전에 볼 라이선스를 확인했어요." },
  ],
  knowledge: [
    { slug: "karpathy-wiki-series-01-rag-vs-wiki", tools: ["rag", "llm-wiki"], why: "RAG와 LLM Wiki를 표로 견주고, 혼자 시작할 때 위키를 고른 까닭을 적었어요." },
    { slug: "karpathy-wiki-series-02-3-layer-architecture", tools: ["llm-wiki"], why: "원본, AI가 정리한 지식, 결과물을 폴더 셋으로 나누는 방법이에요." },
    { slug: "karpathy-wiki-series-03-claude-as-librarian", tools: ["llm-wiki"], why: "폴더마다 CLAUDE.md를 두고 Claude에게 위키 관리를 맡기는 방법이에요." },
    { slug: "karpathy-wiki-series-04-slash-commands", tools: ["llm-wiki"], why: "자료 넣기, 묻기, 점검하기를 명령 셋으로 만들고 한 단계씩 풀었어요." },
    { slug: "karpathy-wiki-series-05-cross-reference-cascade", tools: ["rag", "llm-wiki"], why: "2주 써 보니 자료 하나가 위키 10쪽을 만들거나 고쳤어요. 자동으로 되지 않는 일도 적었어요." },
  ],
  useful: [
    { slug: "uv-content-addressed-cache-explained", tools: ["uv"], why: "uv 0.14에서 캐시가 얼마나 줄었는지 쟀어요. 설치된 파일을 고치면 옆 패키지까지 바뀌는 경우와 되돌리는 방법도 있어요." },
    { slug: "safeshare-dev-story", tools: ["cloudflare-workers"], why: "PDF 공유 서비스를 Cloudflare로 만든 구성이에요. 파일 저장소로 R2를 고른 까닭과 링크 만료를 다루는 방법이 있어요." },
    { slug: "karpathy-wiki-series-02-3-layer-architecture", tools: ["obsidian"], why: "Obsidian 보관함을 나누고, 아직 정리하지 않은 자료만 Dataview로 뽑아 보는 방법이 있어요." },
  ],
};

interface Post {
  slug: string;
  title: string;
  draft: boolean;
}

interface Field {
  id: string;
  tools: readonly { id: string }[];
}

export interface RelatedPost {
  href: string;
  title: string;
  why: string;
  /** 이 글이 다룬 도구 id */
  tools: readonly string[];
}

function linkProblems(posts: readonly Post[], fields: readonly Field[], links: PostLinks): string[] {
  return Object.entries(links).flatMap(([id, entries]) => {
    const field = fields.find((f) => f.id === id);
    if (!field) return [`${id}: 지도에 없는 분야입니다`];
    if (entries.length === 0) return [`${id}: 글이 하나도 없습니다. 맞는 글이 없으면 분야를 지워 주세요`];
    return entries.flatMap(({ slug, why, tools = [] }, i) => {
      const at = `${id}: /blog/${slug} —`;
      const post = posts.find((p) => p.slug === slug);
      if (!post) return [`${at} 없는 글입니다`];
      return [
        ...(post.draft ? [`${at} 아직 초안인 글입니다`] : []),
        ...(entries.findIndex((e) => e.slug === slug) < i ? [`${at} 두 번 적혀 있습니다`] : []),
        ...(why.trim() ? [] : [`${at} 읽을 까닭(why)이 비었습니다`]),
        ...tools.filter((tool) => !field.tools.some((t) => t.id === tool)).map((tool) => `${at} 도구 ${tool} 이(가) 이 분야에 없습니다`),
      ];
    });
  });
}

/**
 * 한 분야를 다룬 글. 어느 분야를 만들든 목록 전체를 검사하고, 하나라도 틀리면 빌드를 멈춘다.
 * posts 에는 초안까지 넣는다. 그래야 없는 글과 아직 공개하지 않은 글을 나눠 알려 줄 수 있다.
 */
export function relatedPosts(field: string, posts: readonly Post[], fields: readonly Field[], links: PostLinks = POST_LINKS): RelatedPost[] {
  const problems = linkProblems(posts, fields, links);
  if (problems.length > 0) throw new Error(`src/lib/ai-map/post-links.ts 의 목록을 고쳐 주세요\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  return (links[field] ?? []).flatMap(({ slug, why, tools = [] }) => {
    const post = posts.find((p) => p.slug === slug);
    return post ? [{ href: `/blog/${slug}`, title: post.title, why, tools }] : [];
  });
}

/** 거꾸로 찾기: 이 글을 이은 분야. 지도와 같은 순서 */
export const fieldsOfPost = (slug: string): FieldName[] => FIELDS.filter(({ id }) => POST_LINKS[id]?.some((p) => p.slug === slug));
