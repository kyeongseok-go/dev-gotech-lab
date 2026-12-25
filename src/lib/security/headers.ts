/**
 * 운영 보안 헤더의 단일 원천. 페이지와 자료 파일은 next.config.ts 의 headers() 로, Worker 를 거치지 않는
 * 정적 파일(/_next/static, public)은 public/_headers 로 붙는다. 여기를 고치면 _headers 도 같이 고친다
 * (e2e/security-headers.spec.ts 가 둘이 같은지 본다).
 *
 * script-src 에 'unsafe-inline' 이 남는 이유: 모든 페이지를 미리 만들어 둔다. 요청마다 nonce 를 만들면 페이지를
 * 매번 새로 그려야 해서 Workers CPU 한도를 넘긴다. Next 가 넣는 인라인 데이터 스크립트는 페이지마다 달라 해시로도 못 묶는다.
 * 대신 바깥 스크립트를 한 곳으로 묶고, 태그에 붙은 인라인 처리기(onclick 등)와 프레임, base, form 을 막는다.
 */
export const CSP_SOURCES = {
  beaconScript: "https://static.cloudflareinsights.com",
  beaconReport: "https://cloudflareinsights.com",
  fontCdn: "https://cdn.jsdelivr.net",
} as const;

/** 1년. 자기 도메인으로 옮길 때 includeSubDomains 와 preload 를 다시 정한다 */
const HSTS_MAX_AGE_SECONDS = 31_536_000;

export function buildCsp(): string {
  const policy: Record<string, readonly string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", CSP_SOURCES.beaconScript],
    "script-src-attr": ["'none'"],
    "style-src": ["'self'", "'unsafe-inline'", CSP_SOURCES.fontCdn],
    "font-src": ["'self'", CSP_SOURCES.fontCdn],
    // 글 본문이 다른 사이트의 https 이미지를 쓴다
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "connect-src": ["'self'", CSP_SOURCES.beaconReport],
    "frame-src": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  // upgrade-insecure-requests 는 넣지 않는다: 같은 와이파이의 휴대폰에서 http 로 여는 미리보기가 통째로 깨진다
  return Object.entries(policy)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

export function securityHeaders(): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: buildCsp() },
    { key: "Strict-Transport-Security", value: `max-age=${HSTS_MAX_AGE_SECONDS}` },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
}
