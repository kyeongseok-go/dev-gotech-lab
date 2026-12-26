/** 운영 주소 — canonical·사이트맵·RSS·JSON-LD·공유 링크가 모두 이 값을 쓴다. 도메인 확정 시 이 값만 변경.
 *  (이전 기본값 gotech-lab.pages.dev 는 DNS 가 없는 주소라 공유 링크·사이트맵이 죽은 링크였다) */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://dev-gotech-lab.kugll9606.workers.dev";
export const SITE_NAME = "GoTechy";
export const SITE_TAGLINE = "Go Build the Technology, more easy.";
/** 검색 결과의 홈 제목. 화면의 큰 제목(home-hero.tsx)과는 따로다 */
export const HOME_TITLE = `새 기술을 한국어로 쉽게 풀고 직접 만져 보는 블로그 | ${SITE_NAME}`;
/** 홈 설명문이자 RSS 피드 소개 */
export const SITE_DESCRIPTION =
  "새로 나온 AI와 개발 기술을 한국어로 쉽게 풀어 쓰고, 직접 만져 볼 수 있는 그림으로 원리를 보여 주는 블로그입니다. AI 도구 지도와 카드뉴스, 직접 만든 서비스의 개발기도 있습니다.";
