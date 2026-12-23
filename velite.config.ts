import rehypePrettyCode from "rehype-pretty-code";
import { defineCollection, defineConfig, s } from "velite";
import { extractPostLinks } from "./src/lib/post-links";
import { updateProblems } from "./src/lib/post-updates";
import { readingMinutes } from "./src/lib/reading-time";

// ------------------------------------------------------------------ blog --
const blogs = defineCollection({
  name: "Blog",
  pattern: "blog/**/*.mdx",
  schema: s.object({
    title: s.string().max(99),
    slug: s.slug("blogs"),
    date: s.isodate(),
    /** 내용을 마지막으로 고친 날. 링크나 오타만 손봤다면 바꾸지 않는다 */
    updated: s.isodate().optional(),
    /** 무엇을 고쳤는지 한 줄씩. updated 가 있으면 필수 */
    changes: s.array(s.object({ date: s.isodate(), note: s.string().min(1).max(120) })).default([]),
    description: s.string().max(999).optional(),
    /** 3줄 요약 (선택). 없으면 상세의 요약 박스는 description 을 보여준다 */
    tldr: s.array(s.string().max(200)).max(3).optional(),
    category: s.string().optional(),
    tags: s.array(s.string()).default([]),
    draft: s.boolean().default(false),
    /** 원문 글자 수로 계산. 컴파일된 body 로 세면 코드까지 세어 몇 배로 부푼다 */
    readingMinutes: s.raw().transform(readingMinutes),
    /** 본문이 가리키는 다른 글의 slug. 백링크와 그래프의 재료 */
    links: s.raw().transform(extractPostLinks),
    body: s.mdx(),
  }),
});

// --------------------------------------------------------------- projects --
const projects = defineCollection({
  name: "Project",
  pattern: "projects/**/*.mdx",
  schema: s.object({
    title: s.string().max(99),
    slug: s.slug("projects"),
    summary: s.string().max(999),
    period: s.string().optional(),
    role: s.string().optional(),
    techStack: s.array(s.string()).default([]),
    repoUrl: s.string().url().optional(),
    demoUrl: s.string().url().optional(),
    featured: s.boolean().default(false),
    draft: s.boolean().default(false),
    body: s.mdx(),
  }),
});

// -------------------------------------------------------------- showcase --
const showcase = defineCollection({
  name: "Showcase",
  pattern: "showcase/**/*.mdx",
  schema: s.object({
    title: s.string().max(99),
    slug: s.slug("showcase"),
    summary: s.string().max(999),
    type: s.string().optional(),
    status: s.enum(["live", "wip", "archived"]).default("wip"),
    stack: s.array(s.string()).default([]),
    externalUrl: s.string().url().optional(),
    repoUrl: s.string().url().optional(),
    featured: s.boolean().default(false),
    draft: s.boolean().default(false),
    body: s.mdx(),
  }),
});

// ----------------------------------------------------------------- config --
export default defineConfig({
  root: "content",
  output: {
    data: ".velite",
    assets: "public/static",
    base: "/static/",
    name: "[name]-[hash:6][ext]",
    clean: true,
  },
  mdx: {
    rehypePlugins: [
      // 두 테마 색을 --shiki-dark / --shiki-light 변수로 함께 내보내고 globals.css 에서 테마별로 고른다
      [rehypePrettyCode, { theme: { dark: "github-dark-default", light: "github-light-default" }, keepBackground: false, defaultLang: { block: "plaintext" } }],
    ],
  },
  collections: { blogs, projects, showcase },
  // 스키마 검사(refine)는 경고만 남기고 통과한다. 수정일 규칙은 여기서 던져 빌드를 멈춘다
  prepare: (data) => {
    const problems = data.blogs.flatMap((post) => updateProblems(post).map((message) => `  ${post.slug}: ${message}`));
    if (problems.length > 0) throw new Error(`수정일 표기를 고쳐 주세요\n${problems.join("\n")}`);
  },
});
