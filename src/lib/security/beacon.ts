import { CSP_SOURCES } from "./headers";

/** Cloudflare Web Analytics 스크립트 태그의 속성. 토큰이 없으면 null */
export function beaconAttributes(token: string | undefined): { src: string; "data-cf-beacon": string } | null {
  const trimmed = token?.trim();
  if (!trimmed) return null;
  return { src: `${CSP_SOURCES.beaconScript}/beacon.min.js`, "data-cf-beacon": JSON.stringify({ token: trimmed }) };
}
