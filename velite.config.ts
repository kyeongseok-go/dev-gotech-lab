import { relative } from "node:path";
import rehypePrettyCode from "rehype-pretty-code";
import { defineCollection, defineConfig, s } from "velite";
import { readCoverSize } from "./src/lib/cover-files";
import { COVER_DIR, coverSourceProblem, reusedCovers } from "./src/lib/post-cover";
import { LOCALES, type Locale } from "./src/lib/i18n/config";
import { sourceHash } from "./src/lib/i18n/source-hash";
import { statusLines, translationProblems, translationState, type BodyFacts, type StatusRow } from "./src/lib/i18n/stale";
import { brokenPostLinks, rehypePostLinks, type BodyScan } from "./src/lib/post-links";
import { parseDay, publishProblems, updateProblems } from "./src/lib/post-updates";
import { readingMinutes } from "./src/lib/reading-time";

/** 파일 경로 → 본문이 가리키는 글. MDX 를 컴파일하면서 채운다 */
const linksByFile = new Map<string, string[]>();
/** 글 slug → 파일 경로. 잘못을 알릴 때 어느 파일인지 적는다 */
const fileBySlug = new Map<string, string>();
/** 파일 경로 → 본문에 적힌 링크 주소와 도판 이름. 번역본 검사에 쓴다 */
const scanByFile = new Map<string, BodyScan>();
/** "en/slug" → 번역본 파일 경로와 본문에서 모은 것 */
const translationFacts = new Map<string, BodyFacts & { file: string }>();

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
      /** MDX 원문. 지문을 만드는 데만 쓰고 내보내지 않는다 */
      raw: s.raw(),
      body: s.mdx(),
    })
    // update: 처럼 이름을 잘못 적은 필드를 조용히 버리지 않는다
    .strict()
    .transform(({ raw, ...post }, { meta }) => {
      const links = linksByFile.get(meta.path);
      if (!links) throw new Error(`${meta.path}: 본문 링크를 모으지 못했습니다`);
      fileBySlug.set(post.slug, meta.path);
      /**
       * links: 본문이 가리키는 다른 글의 slug. 백링크와 그래프의 재료
       * sourceHash: 번역본이 원문을 따라가는지 견주는 지문 (src/lib/i18n/stale.ts)
       */
      return { ...post, sourceHash: sourceHash({ ...post, body: raw }), links: links.filter((slug) => slug !== post.slug) };
    }),
});

// ----------------------------------------------------------- translations --
/**
 * 번역본. content/i18n/<언어>/blog/<slug>.mdx 에 원문과 같은 slug 로 둔다.
 * 날짜, 분류, 대표 그림 파일, 읽는 시간은 원문 것을 화면이 물려받으므로 여기에 적지 않는다 (src/lib/i18n/posts.ts)
 */
const translatedBlogs = (lang: Locale) =>
  defineCollection({
    name: `Blog${lang[0].toUpperCase()}${lang.slice(1)}`,
    pattern: `i18n/${lang}/blog/*.mdx`,
    schema: s
      .object({
        title: s.string().max(99),
        slug: s.slug(`blogs-${lang}`),
        description: s.string().max(999).optional(),
        tldr: s.array(s.string().max(200)).max(3).optional(),
        tags: s.array(s.string()).default([]),
        /** 원문 대표 그림의 대체 글, 덧붙이는 한 줄, 출처 표기를 이 언어로 */
        coverAlt: s.string().trim().min(1).max(200).optional(),
        coverNote: s.string().min(1).max(120).optional(),
        coverSource: s.object({ name: s.string().trim().min(1), license: s.string().trim().min(1) }).strict().optional(),
        /** 번역한 날 */
        translated: day(),
        /** 번역할 때 본 원문의 고친 날(없으면 발행일)과 지문. 지문은 pnpm content 가 찍어 주는 값을 적는다 */
        source: s.object({ updated: day(), hash: s.string().min(1) }).strict(),
        draft: s.boolean().default(false),
        body: s.mdx(),
      })
      .strict()
      .transform((post, { meta }) => {
        const links = linksByFile.get(meta.path);
        const scan = scanByFile.get(meta.path);
        if (!links || !scan) throw new Error(`${meta.path}: 본문 링크를 모으지 못했습니다`);
        translationFacts.set(`${lang}/${post.slug}`, { ...scan, file: meta.path });
        return { ...post, links: links.filter((slug) => slug !== post.slug) };
      }),
  });
const blogsEn = translatedBlogs("en");
const blogsJa = translatedBlogs("ja");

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
      [rehypePostLinks, (filePath: string, slugs: string[], scan: BodyScan) => {
        linksByFile.set(filePath, slugs);
        scanByFile.set(filePath, scan);
      }],
      // 두 테마 색을 --shiki-dark / --shiki-light 변수로 함께 내보내고 globals.css 에서 테마별로 고른다
      [rehypePrettyCode, { theme: { dark: "github-dark-default", light: "github-light-default" }, keepBackground: false, defaultLang: { block: "plaintext" } }],
    ],
  },
  collections: { blogs, blogsEn, blogsJa, projects, showcase, notes },
  // 스키마가 못 보는 것(글 사이의 관계, 날짜끼리의 순서)은 여기서 던져 빌드를 멈춘다.
  // 필드 하나하나의 형식 오류는 package.json 의 velite build --strict 가 멈춘다
  prepare: ({ blogs: posts, projects: works, notes: memos, ...collections }) => {
    const problems = [
      ...posts.flatMap((post) => [...publishProblems(post), ...updateProblems(post)].map((message) => ({ from: post.slug, message }))),
      ...brokenPostLinks(posts),
      ...reusedCovers(posts),
    ].map(({ from, message }) => `  ${relative(process.cwd(), fileBySlug.get(from) ?? from)}: ${message}`);
    // 번역본: 원문과의 관계는 여기서만 볼 수 있다
    const translations = { en: collections.blogsEn, ja: collections.blogsJa };
    const status: StatusRow[] = [];
    for (const lang of LOCALES) {
      for (const translation of translations[lang]) {
        const source = posts.find((post) => post.slug === translation.slug);
        const facts = translationFacts.get(`${lang}/${translation.slug}`) ?? { hrefs: [], figures: [], file: `content/i18n/${lang}/blog/${translation.slug}.mdx` };
        problems.push(...translationProblems(translation, source, posts, facts).map((message) => `  ${relative(process.cwd(), facts.file)}: ${message}`));
        if (source && !translation.draft) status.push({ lang, slug: translation.slug, state: translationState(source, translation), hash: source.sourceHash });
      }
    }
    if (status.length > 0) console.log(`번역 상태\n${statusLines(status).join("\n")}`);
    // pnpm i18n (번역 PR 에서): 원문과 어긋난 번역본이 하나라도 있으면 멈춘다. 평소 빌드는 한국어 오타 수정이 막히지 않게 알리기만 한다
    const behind = status.filter((row) => row.state !== "fresh");
    if (process.env.I18N_STRICT && behind.length > 0) problems.push(...behind.map((row) => `  content/i18n/${row.lang}/blog/${row.slug}.mdx: 원문과 어긋났습니다`));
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
