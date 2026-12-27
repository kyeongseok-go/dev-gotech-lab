import type { ReactNode } from "react";

/** "AI 알고 쓰기" 연재가 편마다 두는 3분 실습 상자. 무엇을 해 보고 무엇이 보이는지를 함께 적는다 */
export function TryIt({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside aria-label={`3분 실습: ${title}`} className="try-it">
      <p className="try-it-head"><span>3분 실습</span>{title}</p>
      <div className="try-it-body">{children}</div>
    </aside>
  );
}
