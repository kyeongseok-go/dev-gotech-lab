import { useEffect, useState } from "react";

/** 글자를 치는 동안 목록과 주소를 매번 고치지 않는다 */
const TYPING_MS = 200;

/** 찾기 칸의 글자. 잠깐 멈추면 주소로 보내고, 주소가 밖에서 바뀌면(뒤로 가기, 모두 지우기) 칸도 따라간다 */
export function useTypedText(q: string, onQuery: (patch: { q: string }) => void) {
  const [text, setText] = useState(q);
  const [shown, setShown] = useState(q);
  if (shown !== q) {
    setShown(q);
    setText(q);
  }
  useEffect(() => {
    if (text === q) return;
    const timer = setTimeout(() => onQuery({ q: text }), TYPING_MS);
    return () => clearTimeout(timer);
  }, [text, q, onQuery]);
  return [text, setText] as const;
}
