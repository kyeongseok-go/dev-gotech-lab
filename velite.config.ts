import { relative } from "node:path";
import rehypePrettyCode from "rehype-pretty-code";
import { defineCollection, defineConfig, s } from "velite";
import { readCoverSize } from "./src/lib/cover-files";
import { COVER_DIR, coverSourceProblem, reusedCovers } from "./src/lib/post-cover";
import { brokenPostLinks, rehypePostLinks } from "./src/lib/post-links";
import { parseDay, publishProblems, updateProblems } from "./src/lib/post-updates";
import { readingMinutes } from "./src/lib/reading-time";

/** 파일 경로 → 본문이 가리키는 글. MDX 를 컴파일하면서 채운다 */
const linksByFile = new Map<string, string[]>();
/** 글 slug → 파일 경로. 잘못을 알릴 때 어느 파일인지 적는다 */
const fileBySlug = new Map<string, string>();

/** YYYY-MM-DD 로만 적는 날짜 */
const day = () =>
  s.string().transform((text, { addIssue }) => {
    const iso = parseDay(text);
    if (!iso) addIssue({ code: "custom", message: `날짜는 YYYY-MM-DD 로 적어 주세요 (지금 값: ${text})` });
    return iso ?? text;
  });

/** 대표 그림. 파일·대체 글·출처가 빠지면 빌드를 멈추고, 화면이 자리를 미리 잡을 크기를 함께 내보낸다 */
const cover = () =>
  s
    .object({
      src: s.string().regex(new RegExp(`^${COVER_DIR}[a-z0-9-]+\\.webp$`), `그림은 저장소에 받아 두고 ${COVER_DIR}이름.webp 로 적어 주세요`),
      alt: s.string().trim().min(1, "그림의 대체 글(alt)을 적어 주세요").max(200),
      kind: s.enum(["official", "generated"]),
      source: s.object({ name: s.string().trim().min(1), url: s.string().regex(/^https:\/\/\S+$/, "출처 주소(source.url)는 https:// 로 적어 주세요"), license: s.string().trim().min(1) }).strict().optional(),
      note: s.string().min(1).max(120).optional(),
    })
    .strict()
    .transform(async (value, { addIssue }) => {
      const size = await readCoverSize(value.src);
      const problem = coverSourceProblem(value) ?? ("problem" in size ? size.problem : null);
      if (problem) addIssue({ code: "custom", message: problem });
      return { ...value, width: "width" in size ? size.width : 0, height: "height" in size ? size.height : 0 };
    });

// ------------------------------------------------------------------ blog --
const blogs = defineCollection({
  name: "Blog",
  pattern: "blog/**/*.mdx",
  schema: s
    .object({
      title: s.string().max(99),
      slug: s.slug("blogs"),
      date: day(),
      /** 내용을 마지막으로 고친 날. 링크나 오타만 손봤다면 바꾸지 않는다 */
      updated: day().optional(),
      /** 무엇을 고쳤는지 한 줄씩. updated 가 있으면 필수 */
      changes: s.array(s.object({ date: day(), note: s.string().min(1).max(120) }).strict()).default([]),
      description: s.string().max(999).optional(),
      /** 3줄 요약 (선택). 없으면 상세의 요약 박스는 description 을 보여준다 */
      tldr: s.array(s.string().max(200)).max(3).optional(),
      /** 대표 그림 (선택). 글 머리와 블로그 목록, 공유 이미지에 쓴다 */
      cover: cover().optional(),
      category: s.string().optional(),
      tags: s.array(s.string()).default([]),
      draft: s.boolean().default(false),
      /** 원문 글자 수로 계산. 컴파일된 body 로 세면 코드까지 세어 몇 배로 부푼다 */
      readingMinutes: s.raw().transform(readingMinutes),
      body: s.mdx(),
    })
    // update: 처럼 이름을 잘못 적은 필드를 조용히 버리지 않는다
    .strict()
    .transform((post, { meta }) => {
      const links = linksByFile.get(meta.path);
      if (!links) throw new Error(`${meta.path}: 본문 링크를 모으지 못했습니다`);
      fileBySlug.set(post.slug, meta.path);
      /** links: 본문이 가리키는 다른 글의 slug. 백링크와 그래프의 재료 */
      return { ...post, links: links.filter((slug) => slug !== post.slug) };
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

// ----------------------------------------------------------------- notes --
/** 지식 그래프에서 여는 짧은 노트. 개인 위키에서 공개하기로 정한 것만 손으로 옮겨 적는다 */
const notes = defineCollection({
  name: "Note",
  pattern: "notes/**/*.mdx",
  schema: s
    .object({
      title: s.string().max(99),
      slug: s.slug("notes"),
      summary: s.string().max(200),
      tags: s.array(s.string()).min(1),
      /** 내용을 마지막으로 확인하고 고친 날 */
      updated: day(),
      /** 이어 읽을 기록. 그래프 노드 id (post:…, project:…, note:…) */
      related: s.array(s.string()).min(1),
      body: s.mdx(),
    })
    .strict(),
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
      [rehypePostLinks, (filePath: string, slugs: string[]) => linksByFile.set(filePath, slugs)],
      // 두 테마 색을 --shiki-dark / --shiki-light 변수로 함께 내보내고 globals.css 에서 테마별로 고른다
      [rehypePrettyCode, { theme: { dark: "github-dark-default", light: "github-light-default" }, keepBackground: false, defaultLang: { block: "plaintext" } }],
    ],
  },
  collections: { blogs, projects, showcase, notes },
  // 스키마가 못 보는 것(글 사이의 관계, 날짜끼리의 순서)은 여기서 던져 빌드를 멈춘다.
  // 필드 하나하나의 형식 오류는 package.json 의 velite build --strict 가 멈춘다
  prepare: ({ blogs: posts, projects: works, notes: memos }) => {
    const problems = [
      ...posts.flatMap((post) => [...publishProblems(post), ...updateProblems(post)].map((message) => ({ from: post.slug, message }))),
      ...brokenPostLinks(posts),
      ...reusedCovers(posts),
    ].map(({ from, message }) => `  ${relative(process.cwd(), fileBySlug.get(from) ?? from)}: ${message}`);
    const open = new Set([
      ...posts.filter((p) => !p.draft).map((p) => `post:${p.slug}`),
      ...works.filter((p) => !p.draft).map((p) => `project:${p.slug}`),
      ...memos.map((n) => `note:${n.slug}`),
    ]);
    for (const { slug, related } of memos) {
      problems.push(...related.filter((id) => !open.has(id)).map((id) => `  content/notes/${slug}: related 의 ${id} 는 공개된 기록이 아닙니다`));
    }
    if (problems.length > 0) throw new Error(`글을 고쳐 주세요\n${problems.join("\n")}`);
  },
});
