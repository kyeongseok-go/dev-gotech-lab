/**
 * 지식 그래프의 주제 노드 — 글·프로젝트·카드의 태그 표기를 하나의 개념으로 묶는 사전.
 * 태그가 "ClaudeCode"·"Claude Code"처럼 제각각이라 태그를 그대로 노드로 쓰면 그래프가 흩어진다.
 * 새 글의 태그가 어디에도 안 걸리면 e2e/graph.spec.ts 가 알려 준다 → 여기에 별칭을 추가한다.
 */
export interface TopicDef {
  id: string;
  label: string;
  /** 소문자. 문서는 태그 전체 일치(뒤 버전 번호 무시), 카드는 제목·태그 속 단어 일치 */
  aliases: readonly string[];
  blurb: string;
}

export const TOPICS: readonly TopicDef[] = [
  { id: "claude-code", label: "Claude Code", aliases: ["claude code", "claudecode", "ecc", "개발 환경"], blurb: "터미널에서 일하는 코딩 에이전트. 이 사이트도 Claude Code와 함께 만들었습니다." },
  { id: "claude", label: "Claude", aliases: ["claude", "claude api", "claude haiku", "claude sonnet", "claude opus", "anthropic"], blurb: "Anthropic의 모델과 API. 리뷰 분석, 요약, 코드 수정에 써 온 기록입니다." },
  { id: "openai", label: "OpenAI · GPT", aliases: ["openai", "gpt", "chatgpt", "codex"], blurb: "GPT 계열 모델과 제품 소식입니다." },
  { id: "gemini", label: "Gemini", aliases: ["gemini", "gemini pro", "deepmind"], blurb: "Google의 모델. 쇼츠 파이프라인에서 실시간 정보 처리를 맡겼습니다." },
  { id: "open-models", label: "오픈 모델", aliases: ["qwen", "llama", "deepseek", "mistral", "kimi", "gemma", "glm", "hugging face", "llama.cpp", "음성 인식"], blurb: "가중치가 공개돼 직접 내려받아 돌릴 수 있는 모델들입니다." },
  { id: "llm", label: "AI · LLM", aliases: ["llm", "llms", "ai", "ai 개발", "언어모델"], blurb: "대규모 언어 모델을 제품에 붙일 때 생기는 공통 문제를 다룹니다." },
  { id: "agents", label: "에이전트", aliases: ["agent", "agents", "agentic", "에이전트"], blurb: "모델이 도구를 골라 여러 단계를 스스로 이어 가는 방식입니다." },
  { id: "mcp", label: "MCP", aliases: ["mcp"], blurb: "모델과 외부 도구를 같은 규격으로 잇는 프로토콜입니다." },
  { id: "rag", label: "RAG · 임베딩", aliases: ["rag", "pgvector", "openai embeddings", "embeddings", "임베딩"], blurb: "질문과 가까운 문서를 찾아 모델에 함께 넣는 방식입니다." },
  { id: "llm-wiki", label: "LLM Wiki", aliases: ["llmwiki", "karpathy", "지식관리", "obsidian", "librarian", "크로스레퍼런스", "claude.md", "아키텍처"], blurb: "원본을 AI가 서로 연결된 문서로 정리하고 계속 고쳐 가는 개인 지식 관리 방식입니다." },
  { id: "automation", label: "자동화", aliases: ["자동화", "생산성", "슬래시커맨드", "ingest", "automation", "celery"], blurb: "반복 작업을 파이프라인과 명령으로 넘긴 기록입니다." },
  { id: "nextjs", label: "Next.js · React", aliases: ["next.js", "nextjs", "react", "vite", "zustand", "pwa"], blurb: "이 사이트와 대부분의 프로젝트가 쓰는 웹 프레임워크입니다." },
  { id: "typescript", label: "TypeScript", aliases: ["typescript", "zod", "node.js", "javascript", "자바스크립트", "bun"], blurb: "타입으로 잘못된 상태를 미리 막는 쪽에 관심이 많습니다." },
  { id: "cloudflare", label: "Cloudflare", aliases: ["cloudflare", "cloudflare workers", "cloudflare pages", "cloudflare d1", "cloudflare r2", "workers", "d1", "r2", "opennext"], blurb: "Workers, D1, R2로 서버비 0원 서비스를 운영합니다." },
  { id: "serverless", label: "엣지 · 서버리스", aliases: ["edge runtime", "서버리스", "serverless", "hono", "vercel", "railway"], blurb: "서버를 직접 두지 않고 요청이 올 때만 코드를 돌립니다." },
  { id: "database", label: "Postgres · Supabase", aliases: ["supabase", "postgresql", "postgres", "postgis", "rls", "drizzle orm", "sqlite", "redis", "database", "datasette"], blurb: "데이터 모델링과 행 단위 권한을 다룬 기록입니다." },
  { id: "python", label: "Python · FastAPI", aliases: ["python", "파이썬", "fastapi", "uv"], blurb: "AI 백엔드와 데이터 파이프라인에 씁니다." },
  { id: "commerce", label: "커머스 · CMS", aliases: ["쇼핑몰", "portone v2", "주문관리", "cms", "관리자 대시보드", "project b", "@dnd-kit"], blurb: "핸드메이드 쇼핑몰을 혼자 만들며 푼 결제와 콘텐츠 편집 문제입니다." },
  { id: "location", label: "지도 · 위치", aliases: ["naver maps", "postgis", "parkmate"], blurb: "목적지 주변 주차장을 찾는 위치 검색을 만들었습니다." },
  { id: "video", label: "영상 생성", aliases: ["youtube", "ffmpeg", "veo", "elevenlabs", "sora", "video", "영상"], blurb: "대본부터 음성, 자막, 렌더링까지 영상 제작을 자동화합니다." },
  { id: "ui", label: "UI · 디자인", aliases: ["shadcn/ui", "tailwind css", "tailwind", "figma", "css", "design", "satori", "recharts", "three.js", "webgl"], blurb: "디자인 시스템과 화면 구현 이야기입니다." },
  { id: "documents", label: "문서 엔진", aliases: ["pdf", "pdfjs-dist", "reveal.js", "ooxml", "safeshare", "mdx", "velite", "그룹웨어"], blurb: "PDF, 슬라이드, 문서 포맷을 다룹니다. 오피스 엔진 개발 경험이 바탕입니다." },
  { id: "devlog", label: "개발기 · 회고", aliases: ["devlog", "회고", "디버깅", "1인 개발", "소개", "블로그", "workmate", "인증"], blurb: "잘된 것보다 막힌 곳을 더 자세히 적은 기록입니다." },
  { id: "security", label: "보안", aliases: ["security", "vulnerability", "보안", "양자내성암호", "exploit"], blurb: "취약점과 권한, 신뢰 경계 이야기입니다." },
  { id: "compute", label: "GPU · 추론", aliases: ["nvidia", "gpu", "tpu", "cuda", "inference", "추론"], blurb: "모델을 빠르고 싸게 돌리는 하드웨어와 기법입니다." },
  { id: "hardware", label: "하드웨어 · 통신", aliases: ["하드웨어", "통신", "esp32", "lte"], blurb: "칩과 전파처럼 소프트웨어 바로 아래에서 벌어지는 이야기입니다." },
  { id: "robotics", label: "로봇", aliases: ["robot", "robots", "humanoid", "로봇"], blurb: "모델이 화면 밖으로 나가는 분야입니다." },
];
