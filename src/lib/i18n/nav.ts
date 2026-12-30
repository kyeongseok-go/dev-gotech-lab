import type { Lang } from "./config";
import { JA_NAME, ja } from "./ja/nav";

/** 머리와 바닥의 문구. 브라우저로 가는 파일이라 짧게 둔다 */
export interface NavText {
  /** 본문으로 건너뛰는 링크 */
  skip: string;
  /** 스크린리더가 읽는 메뉴 이름 */
  mainNav: string;
  /** 로고 링크의 이름 */
  home: string;
  menuOpen: string;
  menuClose: string;
  footerIndex: string;
  /** 바닥의 영어 구호 아래 한 줄 */
  tagline: string;
  /** "KO" 표시를 스크린리더가 읽는 말 */
  koreanOnly: string;
  /** 언어 단추 묶음의 이름 */
  langSwitch: string;
  /** 화면 밝기를 바꾸는 단추의 이름 */
  theme: { toLight: string; toDark: string };
  /** 메뉴 이름을 바꿔 부르는 곳. 없는 주소는 한국어판의 이름을 그대로 쓴다 */
  labels: Record<string, string>;
}

export const NAV_TEXT: Record<Lang, NavText> = {
  ko: {
    skip: "본문으로 건너뛰기",
    mainNav: "주요 메뉴",
    home: "GoTechy 홈",
    menuOpen: "메뉴 열기",
    menuClose: "메뉴 닫기",
    footerIndex: "사이트 목차",
    tagline: "가자!! 기술을 만들고, 더 쉽게 살자.",
    koreanOnly: "",
    langSwitch: "언어",
    theme: { toLight: "라이트 모드로 전환", toDark: "다크 모드로 전환" },
    labels: {},
  },
  en: {
    skip: "Skip to content",
    mainNav: "Main menu",
    home: "GoTechy home",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    footerIndex: "Site index",
    tagline: "Let's go. Build the technology and live a little easier.",
    koreanOnly: "Korean page",
    langSwitch: "Language",
    theme: { toLight: "Switch to light mode", toDark: "Switch to dark mode" },
    labels: { "/card-news": "Card News", "/graph": "Knowledge Graph", "/ai-map": "AI Tool Map" },
  },
  ja,
};

/** 언어 단추에 보이는 짧은 표시와, 스크린리더가 읽는 그 언어의 이름 */
export const LANG_NAMES: Record<Lang, { short: string; name: string }> = {
  ko: { short: "KO", name: "한국어" },
  en: { short: "EN", name: "English" },
  ja: { short: "JA", name: JA_NAME },
};
