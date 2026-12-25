import type { ReactNode } from "react";

/** "GPT-6.3", "GLM-5.3" 처럼 붙임표 뒤에 번호가 오는 짧은 이름. 길면 좁은 화면에서 넘치므로 묶지 않는다 */
const MODEL_NAME = /(?<![\w./-])([A-Za-z]{2,8}-\d[\d.]{0,4})(?![\w/-])/g;

/** 카드 제목 — 모델 이름이 붙임표에서 두 줄로 갈라지지 않게 묶는다. 글자는 바꾸지 않아 복사와 검색 결과가 같다 */
export function TitleText({ children }: { children: string }): ReactNode {
  const parts = children.split(MODEL_NAME);
  if (parts.length === 1) return children;
  // 묶음이 하나인 정규식으로 나누면 홀수 번째가 늘 찾은 이름이다
  return parts.map((part, i) => (i % 2 === 1 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));
}
