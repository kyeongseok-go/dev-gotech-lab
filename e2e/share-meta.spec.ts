/**
 * 검색 결과와 공유 카드에 나오는 정보 — 사이트맵의 모든 페이지를 HTML 그대로 읽어 견준다.
 * Next.js 는 레이아웃과 페이지의 metadata 를 얕게 합친다. 페이지가 openGraph 나 alternates 를 따로 정하면
 * 레이아웃 값이 통째로 사라지므로, 새 페이지가 공용 함수(src/lib/page-metadata.ts)를 빼먹으면 여기서 걸린다.
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./support/fixtures";
import { cardViews, PRODUCTION_ORIGIN } from "./support/site";

const SITE_NAME = "GoTechy";
const COMMON_IMAGE = `${PRODUCTION_ORIGIN}/images/og/gotechy.jpg`;
const RSS_URL = `${PRODUCTION_ORIGIN}/rss.xml`;
/** 영어·일본어판(/en, /ja)은 공유 카드의 언어와 RSS 주소가 그 언어의 것이어야 한다 */
const LOCALE_HEAD: Record<string, { locale: string; rss: string }> = {
  en: { locale: "en_US", rss: `${PRODUCTION_ORIGIN}/en/rss.xml` },
  ja: { locale: "ja_JP", rss: `${PRODUCTION_ORIGIN}/ja/rss.xml` },
};
const headOf = (route: string) => LOCALE_HEAD[route.split("/")[1]] ?? { locale: "ko_KR", rss: RSS_URL };
const MIN_DESCRIPTION = 15;
/** 사이트맵에는 없지만 누구나 열고 공유할 수 있는 페이지 */
const UNLISTED = ["/subscribe", "/services/news"];
/** 공유 그림을 따로 정하지 않아 사이트 공용 그림을 쓰는 페이지 */
const COMMON_IMAGE_PAGES = /^\/(?:$|(?:blog|card-news|graph|services|services\/news|about|subscribe)$|(?:projects|showcase|ai-map)(?:\/|$)|graph\/)/;

interface Head {
  title: string;
  /** name·property 가 같은 태그가 둘이면 값도 둘 */
  meta: Record<string, string[]>;
  canonical: string[];
  rss: string[];
  jsonLd: Record<string, unknown>[];
}

/** 진짜 HTML 파서로 읽는다. 스크립트는 돌리지 않으므로 검색·공유 로봇이 받는 것과 같다 */
async function readHead(page: Page, request: APIRequestContext, route: string): Promise<Head> {
  const res = await request.get(route);
  expect(res.status(), route).toBe(200);
  return page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const all = (selector: string) => [...doc.querySelectorAll(selector)];
    const meta: Record<string, string[]> = {};
    for (const el of all("meta[name], meta[property]")) {
      const key = el.getAttribute("property") ?? el.getAttribute("name")!;
      meta[key] = [...(meta[key] ?? []), el.getAttribute("content") ?? ""];
    }
    const hrefs = (selector: string) => all(selector).map((el) => el.getAttribute("href") ?? "");
    return {
      title: doc.title,
      meta,
      canonical: hrefs('link[rel="canonical"]'),
      rss: hrefs('link[rel="alternate"][type="application/rss+xml"]'),
      jsonLd: all('script[type="application/ld+json"]').flatMap((el) => JSON.parse(el.textContent ?? "null")),
    };
  }, await res.text());
}

async function sitemapRoutes(request: APIRequestContext): Promise<string[]> {
  const xml = await (await request.get("/sitemap.xml")).text();
  const routes = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(routes.length, "사이트맵이 비어 있지 않다").toBeGreaterThan(50);
  return routes;
}

const absolute = (route: string) => new URL(route, PRODUCTION_ORIGIN).href;
const sameUrl = (a: string | undefined, b: string) => !!a && URL.canParse(a) && new URL(a).href === new URL(b).href;

/** 페이지 하나의 문제 목록. 비어 있으면 정상 */
function problemsOf(route: string, { title, meta, canonical, rss }: Head): string[] {
  const one = (key: string) => (meta[key]?.length === 1 ? meta[key][0] : undefined);
  const shareTitle = one("og:title");
  const description = one("description");
  const image = one("og:image");
  const checks: [string, boolean][] = [
    [`제목: ${title}`, title.length > SITE_NAME.length && title.includes(SITE_NAME)],
    [`설명: ${description}`, (description?.length ?? 0) >= MIN_DESCRIPTION],
    [`canonical: ${canonical}`, canonical.length === 1 && sameUrl(canonical[0], absolute(route))],
    [`공유 제목: ${shareTitle}`, title === shareTitle || title === `${shareTitle} | ${SITE_NAME}`],
    [`공유 설명: ${one("og:description")}`, !!description && one("og:description") === description],
    [`공유 주소: ${one("og:url")}`, sameUrl(one("og:url"), absolute(route))],
    [`사이트 이름: ${one("og:site_name")}`, one("og:site_name") === SITE_NAME],
    [`언어: ${one("og:locale")}`, one("og:locale") === headOf(route).locale],
    [`공유 그림: ${image}`, !!image?.startsWith(`${PRODUCTION_ORIGIN}/`)],
    [`그림 설명: ${one("og:image:alt")}`, !!one("og:image:alt")],
    [`트위터 제목: ${one("twitter:title")}`, !!shareTitle && one("twitter:title") === shareTitle],
    [`트위터 그림: ${one("twitter:image")}`, !!image && one("twitter:image") === image],
    [`RSS 태그: ${rss}`, rss.length === 1 && sameUrl(rss[0], headOf(route).rss)],
    [`검색 제외: ${one("robots")}`, !/noindex/.test(one("robots") ?? "")],
  ];
  return checks.filter(([, ok]) => !ok).map(([label]) => `${route} ${label}`);
}

test("모든 페이지에 제목, 설명, 대표 주소, 공유 정보, RSS 태그가 있고 서로 맞는다", async ({ page, request }) => {
  const problems: string[] = [];
  const images = new Set<string>();
  for (const route of [...(await sitemapRoutes(request)), ...UNLISTED]) {
    const head = await readHead(page, request, route);
    problems.push(...problemsOf(route, head));
    for (const image of head.meta["og:image"] ?? []) images.add(image);
  }
  expect.soft(problems).toEqual([]);

  for (const image of images) {
    const res = await request.get(new URL(image).pathname);
    expect.soft(res.status(), image).toBe(200);
    expect.soft(res.headers()["content-type"], image).toMatch(/^image\//);
  }
  expect((await request.get(new URL(RSS_URL).pathname)).status(), "RSS 주소").toBe(200);
});

test("자기 그림이 없는 페이지는 사이트 공용 그림을 큰 카드로 보여 준다", async ({ page, request }) => {
  const routes = [...(await sitemapRoutes(request)), ...UNLISTED].filter((r) => COMMON_IMAGE_PAGES.test(r));
  expect(routes.length).toBeGreaterThan(20);
  for (const route of routes) {
    const { meta } = await readHead(page, request, route);
    expect.soft(meta["og:image"], route).toEqual([COMMON_IMAGE]);
    expect.soft([meta["og:image:width"], meta["og:image:height"]], route).toEqual([["1200"], ["675"]]);
    expect.soft(meta["twitter:card"], route).toEqual(["summary_large_image"]);
  }
  await page.goto(new URL(COMMON_IMAGE).pathname);
  expect(await page.locator("img").evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight])).toEqual([1200, 675]);
});

test("홈은 무엇을 하는 사이트인지 한국어로 먼저 말하고, 사이트 이름을 구조화 데이터로 알린다", async ({ page, request }) => {
  const { title, meta, jsonLd } = await readHead(page, request, "/");
  expect(title).toMatch(/^[가-힣].*블로그 \| GoTechy$/);
  expect(meta.description[0]).toMatch(/^[가-힣]/);
  expect(meta.description[0]).not.toContain("Go Build");

  const sites = jsonLd.filter((d) => d["@type"] === "WebSite");
  expect(sites).toHaveLength(1);
  expect(sites[0]).toMatchObject({ "@context": "https://schema.org", name: SITE_NAME, inLanguage: "ko-KR", description: meta.description[0] });
  expect(sameUrl(String(sites[0].url), PRODUCTION_ORIGIN)).toBe(true);
  // 사이트에 검색 기능이 없으니 검색 상자 항목도 없어야 한다
  expect(sites[0]).not.toHaveProperty("potentialAction");
});

test("홈의 head 에 구글과 네이버의 주인 확인 태그가 하나씩 있다", async ({ page, request }) => {
  const { meta } = await readHead(page, request, "/");
  expect(meta["google-site-verification"]).toEqual(["gwUjTQaSYQuvUXMxLG1cKEZS6s514t6qpVfQNK6OEK4"]);
  expect(meta["naver-site-verification"]).toEqual(["0be12b059c6c5e4a7f9b1791d4f3e1d16aa40059"]);
});

test("카드뉴스 상세는 검색에서 빠진 채로 공유 정보와 RSS 태그를 갖춘다", async ({ page, request }) => {
  const listed = new Set(await sitemapRoutes(request));
  for (const { id, title } of cardViews) {
    const route = `/card-news/${id}`;
    const { meta, canonical, rss } = await readHead(page, request, route);
    expect.soft(meta.robots, route).toEqual(["noindex, follow"]);
    expect.soft(listed.has(route), `${route} 는 사이트맵에 없다`).toBe(false);
    expect.soft(canonical, route).toEqual([absolute(route)]);
    expect.soft(meta["og:title"], route).toEqual([title]);
    expect.soft(meta["og:image"], route).toHaveLength(1);
    expect.soft(meta["og:site_name"], route).toEqual([SITE_NAME]);
    expect.soft(rss, route).toEqual([RSS_URL]);
  }
});
