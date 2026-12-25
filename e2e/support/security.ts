/** 보안 헤더 시험이 함께 쓰는 것 — 응답 헤더 비교와 브라우저가 막은 것 모으기 */
import type { Page } from "@playwright/test";
import { securityHeaders } from "../../src/lib/security/headers";

/** 빠졌거나 값이 다르거나 두 번 붙은(쉼표로 이어진) 보안 헤더를 돌려준다 */
export function headerProblems(where: string, get: (name: string) => string | null | undefined): string[] {
  return securityHeaders()
    .filter(({ key, value }) => get(key.toLowerCase()) !== value)
    .map(({ key }) => `${where} ${key}: ${get(key.toLowerCase()) ?? "없음"}`);
}

/** 브라우저가 CSP 때문에 막은 것. 페이지를 옮겨 다녀도 계속 쌓인다 */
export async function collectCspViolations(page: Page): Promise<string[]> {
  const found: string[] = [];
  await page.exposeBinding("__cspViolation", ({ page: from }, text: string) => {
    found.push(`${new URL(from.url()).pathname} ${text}`);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const report = (window as unknown as { __cspViolation: (text: string) => void }).__cspViolation;
      report(`${event.effectiveDirective} ← ${event.blockedURI} (${event.sourceFile}:${event.lineNumber})`);
    });
  });
  return found;
}
