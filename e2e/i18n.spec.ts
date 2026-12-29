/**
 * 영어·일본어판 — 주소와 언어를 오가는 규칙, 제목 id.
 * 화면이 쓰는 함수(src/lib)를 그대로 불러 확인한다.
 */
import { headingId } from "../src/lib/heading-id";
import { languageAlternates, langOfPath, localizePath, stripLang, xDefaultLang } from "../src/lib/i18n/config";
import { FIGURE_TEXT, LOCALIZED_FIGURES } from "../src/lib/i18n/figures";
import { expect, test } from "./support/fixtures";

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
