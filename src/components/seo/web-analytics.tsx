import { beaconAttributes } from "@/lib/security/beacon";

/**
 * 방문 분석(Cloudflare Web Analytics, 무료). 빌드할 때 NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN 이 있을 때만 들어간다.
 * 토큰은 페이지에 그대로 실리는 공개 값이라 비밀이 아니다.
 */
export function WebAnalytics() {
  const attributes = beaconAttributes(process.env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN);
  return attributes && <script defer {...attributes} />;
}
