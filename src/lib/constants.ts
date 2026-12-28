/** 운영 주소 — canonical·사이트맵·RSS·JSON-LD·공유 링크가 모두 이 값을 쓴다. 2026-12-27 에 workers.dev 에서 옮겼다 */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gotech.blog";
/** 옮기기 전 주소. 이미 퍼진 링크가 있어 끄지 않고 새 주소로 넘긴다(next.config.ts) */
const FIRST_HOST = "dev-gotech-lab.kugll9606.workers.dev";
export const OLD_HOSTS = [FIRST_HOST, "www.gotech.blog"] as const;
/** 옛 주소로 온 요청을 새 주소의 같은 쪽으로 넘기는 규칙. Worker 로 묶은 판은 첫 화면에서 빈 :path* 를 지우지 못해 "/:path*" 라는 없는 곳으로 보내므로 "/" 를 따로, 먼저 둔다 */
export const oldHostRedirects = () =>
  OLD_HOSTS.flatMap((value) =>
    ["/", "/:path*"].map((source) => ({ source, has: [{ type: "host" as const, value }], destination: `${SITE_URL}${source}`, permanent: true as const })),
  );
/** RSS 고유 번호의 앞부분. 읽는 프로그램은 이 번호로 새 글을 가리므로, 주소를 옮겨도 바꾸지 않는다 */
export const FEED_ID_ORIGIN = `https://${FIRST_HOST}`;
export const SITE_NAME = "GoTechy";
/**
 * 검색 도구에 사이트 주인임을 알리는 공개 태그. 홈의 <head> 에만 나온다. 확인된 뒤에도 지우면 주인 확인이 풀린다.
 * google 은 서치 콘솔, naver-site-verification 은 네이버 서치어드바이저의 값이다.
 */
export const SITE_VERIFICATION = {
  google: "gwUjTQaSYQuvUXMxLG1cKEZS6s514t6qpVfQNK6OEK4",
  other: { "naver-site-verification": "0be12b059c6c5e4a7f9b1791d4f3e1d16aa40059" },
};
export const SITE_TAGLINE = "Go Build the Technology, more easy.";
/** 검색 결과의 홈 제목. 화면의 큰 제목(home-hero.tsx)과는 따로다 */
export const HOME_TITLE = `새 기술을 한국어로 쉽게 풀고 직접 만져 보는 블로그 | ${SITE_NAME}`;
/** 홈 설명문이자 RSS 피드 소개 */
export const SITE_DESCRIPTION =
  "새로 나온 AI와 개발 기술을 한국어로 쉽게 풀어 쓰고, 직접 만져 볼 수 있는 그림으로 원리를 보여 주는 블로그입니다. AI 도구 지도와 카드뉴스, 직접 만든 서비스의 개발기도 있습니다.";
