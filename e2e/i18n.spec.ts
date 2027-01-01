/**
 * 영어·일본어판 — 주소와 언어를 오가는 규칙, 제목 id, 낡은 번역 판정, 그리고 실제 화면.
 * 규칙은 화면이 쓰는 함수(src/lib)를 그대로 불러 확인한다.
 * 화면 시험은 공개 스위치(I18N_PUBLIC)가 켜진 빌드와 꺼진 빌드 어느 쪽에서 돌려도 그 상태의 약속을 확인한다.
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { headingId } from "../src/lib/heading-id";
import { languageAlternates, langOfPath, localizePath, stripLang, xDefaultLang } from "../src/lib/i18n/config";
import { FIGURE_TEXT, LOCALIZED_FIGURES } from "../src/lib/i18n/figures";
import { localizeHref } from "../src/lib/i18n/links";
import { sourceHash } from "../src/lib/i18n/source-hash";
import { statusLines, translationProblems, translationState } from "../src/lib/i18n/stale";
import { switchTargets } from "../src/lib/i18n/switch";
import { expect, test } from "./support/fixtures";
import { blogs, LOCALES, localeRoutes, PRODUCTION_ORIGIN, translations, type Locale } from "./support/site";

test.describe("주소와 언어", () => {
  test("주소의 첫 칸이 en·ja 일 때만 그 언어판이다", () => {
    expect(langOfPath("/")).toBe("ko");
    expect(langOfPath("/blog/hello-world")).toBe("ko");
    expect(langOfPath("/en")).toBe("en");
    expect(langOfPath("/ja/blog/x")).toBe("ja");
    // en 으로 시작할 뿐인 주소는 한국어판이다
    expect(langOfPath("/english")).toBe("ko");
    expect(langOfPath("/fr/blog")).toBe("ko");
  });

  test("언어 표시를 떼고 붙여도 처음 주소로 돌아온다", () => {
    expect(stripLang("/en")).toBe("/");
    expect(stripLang("/ja/blog/x")).toBe("/blog/x");
    expect(stripLang("/blog/x")).toBe("/blog/x");
    expect(localizePath("/", "ja")).toBe("/ja");
    expect(localizePath("/blog/x", "en")).toBe("/en/blog/x");
    expect(localizePath("/blog/x", "ko")).toBe("/blog/x");
    for (const path of ["/", "/blog", "/blog/x"]) for (const lang of ["en", "ja"] as const) expect(stripLang(localizePath(path, lang))).toBe(path);
  });

  test("hreflang 묶음은 실제로 있는 판만 담고, 영어판이 있으면 영어를 기본으로 알린다", () => {
    expect(languageAlternates("/blog/x", ["ko", "en", "ja"], true)).toEqual({ ko: "/blog/x", en: "/en/blog/x", ja: "/ja/blog/x", "x-default": "/en/blog/x" });
    expect(languageAlternates("/", ["ko", "ja"], true)).toEqual({ ko: "/", ja: "/ja", "x-default": "/" });
    expect(xDefaultLang(["ko", "ja"])).toBe("ko");
  });

  test("번역본이 없거나 공개 전이면 hreflang 묶음을 만들지 않는다", () => {
    expect(languageAlternates("/blog/x", ["ko"], true)).toBeUndefined();
    expect(languageAlternates("/blog/x", ["ko", "en", "ja"], false)).toBeUndefined();
  });
});

test.describe("제목 id", () => {
  test("한국어 제목은 옛 규칙 그대로라 이미 퍼진 #주소 가 바뀌지 않는다", () => {
    expect(headingId("뻘짓 #1. Read 도구의 시각화 함정")).toBe("뻘짓-1-read-도구의-시각화-함정");
    expect(headingId("왜 1인 개발자에게 특히 잘 맞는가", "ko")).toBe("왜-1인-개발자에게-특히-잘-맞는가");
  });

  test("일본어 제목은 가나와 한자가 남아 빈 값이 되지 않는다", () => {
    expect(headingId("遠回り #1 Readツールの表示にだまされる", "ja")).toBe("遠回り-1-readツールの表示にだまされる");
    // 옛 규칙으로는 영문과 숫자만 남는다
    expect(headingId("高くついた授業料", "ko")).toBe("");
    expect(headingId("高くついた授業料", "ja")).toBe("高くついた授業料");
  });

  test("영어 제목은 소문자와 붙임표로 바뀐다", () => {
    expect(headingId("Wrong turn #3: Staying zoomed in (this one was big)", "en")).toBe("wrong-turn-3-staying-zoomed-in-this-one-was-big");
  });
});

test("번역이 끝난 도판은 세 언어의 문구를 모두 갖고 있다", () => {
  expect(LOCALIZED_FIGURES).toEqual(expect.arrayContaining(["Callout", "FlowSteps"]));
  for (const lang of ["ko", "en", "ja"] as const) {
    const text = FIGURE_TEXT[lang];
    for (const label of [...Object.values(text.callout), text.flowInside("A"), text.flowData, text.table, text.checkboxDone, text.checkboxTodo]) expect(label.trim(), lang).not.toBe("");
  }
  // 한국어 문구는 번역 준비 전과 같아야 한다
  expect(FIGURE_TEXT.ko.callout).toEqual({ info: "정보", warning: "주의", tip: "팁" });
  expect(FIGURE_TEXT.ko.flowInside("브라우저")).toBe("브라우저 안에서");
});

test.describe("낡은 번역 판정", () => {
  const source = { slug: "x", draft: false, date: "2026-03-10T00:00:00.000Z", sourceHash: "aaaaaaaaaaaa" };
  const doc = { slug: "x", draft: false, source: { updated: "2026-03-10", hash: "aaaaaaaaaaaa" }, coverAlt: "alt", links: [] as string[] };

  test("원문 지문이 같으면 최신, 지문만 다르면 어긋남, 고친 날이 번역 뒤면 낡음이다", () => {
    expect(translationState(source, doc)).toBe("fresh");
    expect(translationState({ ...source, sourceHash: "bbbbbbbbbbbb" }, doc)).toBe("drift");
    expect(translationState({ ...source, sourceHash: "bbbbbbbbbbbb", updated: "2026-12-20T00:00:00.000Z" }, doc)).toBe("stale");
    // 지문이 같으면 날짜만 바뀌어도 낡지 않았다
    expect(translationState({ ...source, updated: "2026-12-20T00:00:00.000Z" }, doc)).toBe("fresh");
  });

  test("원문 지문은 줄 끝 공백과 줄바꿈 표기에는 그대로고, 글자가 바뀌면 달라진다", () => {
    const base = { title: "제목", description: "설명", tldr: ["하나", "둘"], body: "본문 첫 줄\n둘째 줄\n" };
    expect(sourceHash(base)).toMatch(/^[0-9a-f]{12}$/);
    expect(sourceHash({ ...base, body: "본문 첫 줄  \r\n둘째 줄\r\n\r\n" })).toBe(sourceHash(base));
    expect(sourceHash({ ...base, body: "본문 첫 줄\n둘째 줄!\n" })).not.toBe(sourceHash(base));
    expect(sourceHash({ ...base, tldr: ["하나", "셋"] })).not.toBe(sourceHash(base));
  });

  test("빌드를 멈출 잘못: 원문 없음, 깨진 링크, 언어판 주소 직접 적기, 그림 설명 누락, 번역 안 된 도판", () => {
    const posts = [{ slug: "x", draft: false }, { slug: "draft-one", draft: true }];
    const clean = { hrefs: ["/blog/x", "https://example.com"], figures: ["Callout"] };
    expect(translationProblems(doc, source, posts, clean)).toEqual([]);
    expect(translationProblems(doc, undefined, posts, clean)).toHaveLength(1);
    expect(translationProblems(doc, { ...source, draft: true }, posts, clean)).toHaveLength(1);
    expect(translationProblems({ ...doc, links: ["draft-one", "gone"] }, source, posts, clean)).toHaveLength(2);
    expect(translationProblems(doc, source, posts, { hrefs: ["/en/blog/x", "/ja"], figures: [] })).toHaveLength(2);
    expect(translationProblems({ ...doc, coverAlt: undefined }, { ...source, cover: {} }, posts, clean)).toHaveLength(1);
    expect(translationProblems(doc, { ...source, cover: { source: { name: "a" } } }, posts, clean)).toHaveLength(1);
    expect(translationProblems(doc, source, posts, { hrefs: [], figures: ["Callout", "PickleStage"] })).toHaveLength(1);
    // 초안 번역본은 검사하지 않는다
    expect(translationProblems({ ...doc, draft: true }, undefined, posts, clean)).toEqual([]);
  });

  test("번역 상태 표는 낡은 글에만 지금 원문 지문을 알려 준다", () => {
    const [fresh, drift] = statusLines([
      { lang: "en", slug: "x", state: "fresh", hash: "aaaaaaaaaaaa" },
      { lang: "ja", slug: "x", state: "drift", hash: "bbbbbbbbbbbb" },
    ]);
    expect(fresh).not.toContain("aaaaaaaaaaaa");
    expect(drift).toContain("bbbbbbbbbbbb");
  });
});

test.describe("언어 단추와 본문 링크", () => {
  const translated = { en: ["a", "b"], ja: ["a"] };

  test("홈과 글 목록은 세 언어, 글 상세는 번역본이 있는 언어만 단추가 나온다", () => {
    expect(switchTargets("/", translated).map((t) => t.href)).toEqual(["/", "/en", "/ja"]);
    expect(switchTargets("/ja/blog", translated)).toEqual([
      { lang: "ko", href: "/blog", current: false },
      { lang: "en", href: "/en/blog", current: false },
      { lang: "ja", href: "/ja/blog", current: true },
    ]);
    expect(switchTargets("/en/blog/b", translated).map((t) => t.href)).toEqual(["/blog/b", "/en/blog/b"]);
    expect(switchTargets("/blog/c", translated).map((t) => t.lang)).toEqual(["ko"]);
  });

  test("한국어로만 있는 화면에서 다른 언어를 누르면 그 언어의 홈으로 간다", () => {
    expect(switchTargets("/card-news", translated).map((t) => t.href)).toEqual(["/card-news", "/en", "/ja"]);
    expect(switchTargets("/about/", translated).map((t) => t.href)).toEqual(["/about", "/en", "/ja"]);
  });

  test("본문 링크는 그 언어판이 있으면 그리로, 없으면 한국어 화면이라고 표시한다", () => {
    const en = new Set(translated.en);
    expect(localizeHref("/blog/a", "en", en)).toEqual({ href: "/en/blog/a", korean: false });
    expect(localizeHref("/blog/a#part", "en", en)).toEqual({ href: "/en/blog/a#part", korean: false });
    expect(localizeHref("/blog/c", "en", en)).toEqual({ href: "/blog/c", korean: true });
    expect(localizeHref("/blog", "ja", new Set())).toEqual({ href: "/ja/blog", korean: false });
    expect(localizeHref("/card-news", "ja", new Set())).toEqual({ href: "/card-news", korean: true });
    for (const href of ["https://example.com/blog/a", "#part", "mailto:a@example.com", "/files/a.py", "/images/a.png"]) {
      expect(localizeHref(href, "en", en), href).toEqual({ href, korean: false });
    }
  });
});

/* ───────── 화면 ───────── */

const OG_LOCALE = { ko: "ko_KR", en: "en_US", ja: "ja_JP" } as const;
const HANGUL = /[가-힣]/;
const absolute = (route: string) => `${PRODUCTION_ORIGIN}${route === "/" ? "" : route}`;
const sameUrl = (a: string, b: string) => new URL(a).href === new URL(b).href;

interface Head {
  canonical: string[];
  rss: string[];
  robots: string;
  locale: string;
  otherLocales: string[];
  hreflang: Record<string, string>;
}

/** 스크립트를 돌리지 않고 받은 HTML 그대로 읽는다. 검색 로봇이 보는 것과 같다 */
async function readHead(page: Page, request: APIRequestContext, route: string): Promise<Head> {
  const res = await request.get(route);
  expect(res.status(), route).toBe(200);
  return page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const all = (selector: string) => [...doc.querySelectorAll(selector)];
    const content = (selector: string) => all(selector).map((el) => el.getAttribute("content") ?? "");
    return {
      canonical: all('link[rel="canonical"]').map((el) => el.getAttribute("href") ?? ""),
      rss: all('link[rel="alternate"][type="application/rss+xml"]').map((el) => el.getAttribute("href") ?? ""),
      robots: content('meta[name="robots"]').join(","),
      locale: content('meta[property="og:locale"]').join(","),
      otherLocales: content('meta[property="og:locale:alternate"]'),
      hreflang: Object.fromEntries(all('link[rel="alternate"][hreflang]').map((el) => [el.getAttribute("hreflang"), el.getAttribute("href")])),
    };
  }, await res.text());
}

/** 이 빌드에서 공개 스위치가 켜졌는지. 꺼진 빌드는 영어 홈이 검색에서 빠져 있다 */
async function isPublicBuild(page: Page, request: APIRequestContext): Promise<boolean> {
  return !/noindex/.test((await readHead(page, request, "/en")).robots);
}

/** 이 주소의 글이 있는 언어 (한국어 포함) */
function langsOf(koreanRoute: string): ("ko" | Locale)[] {
  const slug = /^\/blog\/(.+)$/.exec(koreanRoute)?.[1];
  return ["ko", ...LOCALES.filter((lang) => !slug || translations[lang].some((d) => d.slug === slug))];
}

test("번역본이 두 언어에 세 편씩 있고 모두 공개된 원문을 가리킨다", () => {
  for (const lang of LOCALES) {
    expect(translations[lang].length, lang).toBeGreaterThanOrEqual(3);
    for (const doc of translations[lang]) expect(blogs.map((b) => b.slug), `${lang}/${doc.slug}`).toContain(doc.slug);
  }
});

test("영어·일본어 화면은 그 언어로 표시돼 열리고, 대표 주소·공유 언어·RSS 가 그 언어의 것이다", async ({ page, request, diag }) => {
  for (const route of localeRoutes) {
    const lang = route.split("/")[1] as Locale;
    const head = await readHead(page, request, route);
    expect.soft(head.canonical.length === 1 && sameUrl(head.canonical[0], absolute(route)), `${route} canonical ${head.canonical}`).toBe(true);
    expect.soft(head.locale, route).toBe(OG_LOCALE[lang]);
    expect.soft(head.rss.length === 1 && sameUrl(head.rss[0], absolute(`/${lang}/rss.xml`)), `${route} RSS ${head.rss}`).toBe(true);

    await page.goto(route);
    // 서버가 보낸 <html lang> 은 한국어지만, 본문은 lang 이 달린 요소 안에 있고 스크립트가 <html lang> 도 맞춘다
    await expect(page.locator(`#main > div[lang="${lang}"] > main`), route).toHaveCount(1);
    await expect(page.locator("html"), route).toHaveAttribute("lang", lang);
    await expect(page.locator("main h1"), route).toHaveCount(1);
    // 한국어라고 표시한 곳(언어 단추의 "한국어") 말고는 한글이 남아 있지 않다
    const leftover = await page.evaluate(() => {
      const copy = document.body.cloneNode(true) as HTMLElement;
      for (const el of copy.querySelectorAll('[lang="ko"], script, style')) el.remove();
      return (copy.textContent ?? "").match(/[^\n]{0,20}[가-힣][^\n]{0,20}/)?.[0] ?? "";
    });
    expect.soft(leftover, `${route} 에 남은 한글`).toBe("");
    for (const attr of ["aria-label", "alt", "title"]) {
      const values = await page.locator(`[${attr}]`).evaluateAll((els, name) => els.map((el) => el.getAttribute(name) ?? ""), attr);
      expect.soft(values.filter((v) => HANGUL.test(v)), `${route} ${attr}`).toEqual([]);
    }
  }
  diag.assertClean();
});

test("공개 스위치: 켜지면 세 언어판이 hreflang 으로 서로를 가리키고, 꺼지면 영어·일본어판이 검색과 사이트맵에서 빠진다", async ({ page, request }) => {
  const isPublic = await isPublicBuild(page, request);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const koreanRoutes = ["/", "/blog", ...new Set(LOCALES.flatMap((lang) => translations[lang].map((d) => `/blog/${d.slug}`)))];

  for (const koreanRoute of koreanRoutes) {
    const langs = langsOf(koreanRoute);
    const want = Object.fromEntries([...langs.map((lang) => [lang, absolute(localizePath(koreanRoute, lang))]), ["x-default", absolute(localizePath(koreanRoute, xDefaultLang(langs)))]]);
    for (const lang of langs) {
      const route = localizePath(koreanRoute, lang);
      const head = await readHead(page, request, route);
      const got = Object.fromEntries(Object.entries(head.hreflang).map(([k, v]) => [k, new URL(v).href.replace(/\/$/, "")]));
      if (isPublic) {
        // 모든 판이 같은 묶음(자기 자신 포함)을 싣는다
        expect.soft(got, `${route} hreflang`).toEqual(want);
        expect.soft(head.otherLocales.sort(), `${route} og:locale:alternate`).toEqual(langs.filter((l) => l !== lang).map((l) => OG_LOCALE[l]).sort());
        expect.soft(head.robots, `${route} robots`).not.toMatch(/noindex/);
        expect.soft(sitemap, `${route} 사이트맵`).toContain(`<loc>${absolute(route)}</loc>`);
      } else {
        expect.soft(got, `${route} hreflang`).toEqual({});
        if (lang !== "ko") {
          expect.soft(head.robots, `${route} robots`).toMatch(/noindex/);
          expect.soft(sitemap, `${route} 사이트맵`).not.toContain(`<loc>${absolute(route)}</loc>`);
        }
      }
    }
  }
  expect(sitemap.includes("xhtml:link"), "사이트맵의 hreflang").toBe(isPublic);
  // 번역본이 없는 한국어 글에는 어느 쪽이든 hreflang 이 없다
  const untranslated = blogs.find((b) => langsOf(`/blog/${b.slug}`).length === 1)!;
  expect((await readHead(page, request, `/blog/${untranslated.slug}`)).hreflang).toEqual({});
});

test("언어 단추: 영어 글에서 일본어와 한국어 글로 오가고, 번역이 없는 언어의 단추는 나오지 않는다", async ({ page, request }) => {
  const isPublic = await isPublicBuild(page, request);
  const { slug } = translations.en.find((d) => translations.ja.some((j) => j.slug === d.slug))!;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/en/blog/${slug}`);
  const switcher = page.locator("header ul.lang-switch");
  await expect(switcher.locator("li")).toHaveCount(3);
  await expect(switcher.locator('[aria-current="true"]')).toHaveText(/EN/);
  await switcher.locator('a[hreflang="ja"]').click();
  await expect(page).toHaveURL(new RegExp(`/ja/blog/${slug}$`));
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await page.locator('header ul.lang-switch a[hreflang="ko"]').click();
  await expect(page).toHaveURL(new RegExp(`/blog/${slug}$`));
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");

  // 한국어 화면의 단추는 공개한 뒤에만 나온다
  await expect(page.locator("header ul.lang-switch")).toHaveCount(isPublic ? 1 : 0);
  const untranslated = blogs.find((b) => langsOf(`/blog/${b.slug}`).length === 1)!;
  await page.goto(`/blog/${untranslated.slug}`);
  await expect(page.locator("header ul.lang-switch")).toHaveCount(0);
});

test("번역이 없는 글, 없는 언어, 한국어로만 있는 화면의 언어판 주소는 404 다", async ({ request }) => {
  const untranslated = blogs.find((b) => langsOf(`/blog/${b.slug}`).length === 1)!;
  for (const route of [`/en/blog/${untranslated.slug}`, `/ja/blog/${untranslated.slug}`, "/en/blog/no-such-post", "/fr", "/fr/blog", "/en/card-news", "/ja/about"]) {
    expect.soft((await request.get(route)).status(), route).toBe(404);
  }
});

test("번역본 본문의 글 링크는 그 언어판이 있으면 그리로 가고, 없으면 한국어 글이라고 표시한다", async ({ page, request }) => {
  let checked = 0;
  for (const lang of LOCALES) {
    const has = new Set(translations[lang].map((d) => d.slug));
    for (const doc of translations[lang]) {
      await page.goto(`/${lang}/blog/${doc.slug}`);
      const links = await page.locator("#article-body a[href^='/']").evaluateAll((els) => els.map((el) => ({ href: el.getAttribute("href")!, hreflang: el.getAttribute("hreflang") })));
      for (const { href, hreflang } of links) {
        const want = localizeHref(stripLang(href.replace(/[?#].*$/, "")), lang, has);
        expect.soft(href.replace(/[?#].*$/, ""), `${lang}/${doc.slug} ${href}`).toBe(want.href);
        expect.soft(hreflang, `${lang}/${doc.slug} ${href}`).toBe(want.korean ? "ko" : null);
        expect.soft((await request.get(href)).status(), href).toBe(200);
        checked++;
      }
      // 원문으로 가는 길이 글마다 있다
      await expect(page.locator(`main a[hreflang="ko"][href="/blog/${doc.slug}"]`).first()).toBeVisible();
    }
  }
  expect(checked, "본문에 사이트 안 링크가 하나는 있어야 이 시험이 뜻이 있다").toBeGreaterThan(0);
});

test("언어별 RSS 는 번역된 글만 그 언어의 주소로 싣는다", async ({ request }) => {
  for (const lang of LOCALES) {
    const res = await request.get(`/${lang}/rss.xml`);
    expect(res.status(), lang).toBe(200);
    expect(res.headers()["content-type"], lang).toContain("application/rss+xml");
    const xml = await res.text();
    expect(xml).toContain(`<language>${lang}</language>`);
    expect(xml).toContain(`<atom:link href="${absolute(`/${lang}/rss.xml`)}"`);
    const links = [...xml.matchAll(/<item>\s*<title>[^<]*<\/title>\s*<link>([^<]+)<\/link>/g)].map((m) => m[1]);
    expect(links.sort(), lang).toEqual(translations[lang].map((d) => absolute(`/${lang}/blog/${d.slug}`)).sort());
    expect(HANGUL.test(xml), `${lang} 피드에 한글이 없다`).toBe(false);
  }
});

test("목차의 #주소 는 본문 제목의 id 와 맞고, 일본어 제목도 id 가 비지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const lang of LOCALES) {
    for (const doc of translations[lang]) {
      await page.goto(`/${lang}/blog/${doc.slug}`);
      const ids = await page.locator("#article-body :is(h2, h3)").evaluateAll((els) => els.map((el) => el.id));
      expect(ids.length, `${lang}/${doc.slug}`).toBeGreaterThan(0);
      expect.soft(ids.filter((id) => id === ""), `${lang}/${doc.slug} 빈 id`).toEqual([]);
      expect.soft(new Set(ids).size, `${lang}/${doc.slug} 겹치는 id`).toBe(ids.length);
      const targets = await page.locator("aside nav a[href^='#']").evaluateAll((els) => els.map((el) => decodeURIComponent(el.getAttribute("href")!.slice(1))));
      expect(targets.length, `${lang}/${doc.slug} 목차`).toBeGreaterThan(0);
      for (const target of targets) expect.soft(ids, `${lang}/${doc.slug} 목차 #${target}`).toContain(target);
    }
  }
});

test("일본어 화면은 기기의 일본어 글꼴 순서를 쓰고 낱말 단위 줄바꿈(keep-all)을 푼다. 한국어 화면은 그대로다", async ({ page }) => {
  const styleOf = (selector: string) => page.locator(selector).first().evaluate((el) => {
    const { fontFamily, wordBreak, lineBreak } = getComputedStyle(el);
    return { fontFamily, wordBreak, lineBreak };
  });
  await page.goto(`/ja/blog/${translations.ja[0].slug}`);
  for (const selector of ["#article-body p", "main h1"]) {
    const style = await styleOf(selector);
    expect(style.fontFamily, selector).toMatch(/^"?Hiragino Sans/);
    expect(style.fontFamily, selector).not.toContain("Gotechy Sans");
    expect(style, selector).toMatchObject({ wordBreak: "normal", lineBreak: "strict" });
  }
  await page.goto(`/en/blog/${translations.en[0].slug}`);
  expect(await styleOf("#article-body p")).toMatchObject({ wordBreak: "normal" });
  expect((await styleOf("#article-body p")).fontFamily).toContain("Gotechy Sans");
  await page.goto(`/blog/${translations.ja[0].slug}`);
  const korean = await styleOf("#article-body p");
  expect(korean.wordBreak).toBe("keep-all");
  expect(korean.fontFamily).toMatch(/^"?Gotechy Sans/);
});

test("영어·일본어 화면은 320px 에서도 옆으로 넘치지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  for (const route of localeRoutes) {
    await page.goto(route);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect.soft(overflow, route).toBeLessThanOrEqual(0);
  }
});

test("머리 메뉴는 언어 단추가 들어와도 1024px 부터 한 줄에 들어가고, 단추가 접히지 않는다", async ({ page }) => {
  const slug = translations.en[0].slug;
  for (const width of [1024, 1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of ["/", `/blog/${slug}`, "/en", "/ja", `/ja/blog/${slug}`]) {
      await page.goto(route);
      const nav = page.locator("header nav").first();
      const overflow = await nav.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect.soft(overflow, `${route} @${width} 메뉴 넘침`).toBeLessThanOrEqual(0);
      const switcher = page.locator("header ul.lang-switch");
      if ((await switcher.count()) > 0) expect.soft((await switcher.boundingBox())!.height, `${route} @${width} 언어 단추 높이`).toBeLessThanOrEqual(40);
    }
  }
});
