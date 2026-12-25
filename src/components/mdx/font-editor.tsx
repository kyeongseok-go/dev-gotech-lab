"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FONT_FAMILY, FONT_LICENSE, SAMPLES, type Sample } from "@/lib/font-rules";

type FontState = "idle" | "loading" | "ready" | "failed";

/** 도판이 이만큼 가까워지면 글꼴을 받기 시작한다 */
const NEAR = "400px 0px";
const [FIRST] = SAMPLES;

/** 도판이 화면에 가까워지면 글꼴을 한 번 받고, 받았는지 알려 준다 */
function useFontNear(root: React.RefObject<HTMLElement | null>): FontState {
  const [state, setState] = useState<FontState>("idle");
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let isGone = false;
    const settle = (next: FontState) => { if (!isGone) setState(next); };
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      settle("loading");
      document.fonts.load(`1em "${FONT_FAMILY}"`, FIRST.text).then(
        (faces) => settle(faces.length > 0 ? "ready" : "failed"),
        () => settle("failed"),
      );
    }, { rootMargin: NEAR });
    observer.observe(el);
    return () => {
      isGone = true;
      observer.disconnect();
    };
  }, [root]);
  return state;
}

function Status({ font, sample }: { font: FontState; sample: Sample | null }) {
  if (font === "failed") return <><strong className="block text-on-surface">글꼴을 받지 못해서 색이 보이지 않아요</strong>글은 그대로 쓸 수 있어요. 새로 고치면 글꼴을 다시 받아요.{sample && ` 글꼴이 있으면 이렇게 보여요. ${sample.note}`}</>;
  if (font === "loading") return <>글꼴을 받고 있어요. 약 153KB예요. 글은 지금부터 써도 돼요.</>;
  if (sample) return <>{sample.note}</>;
  return <>쓰는 대로 글꼴이 앞뒤를 보고 모양을 바꿔요. 자주 보이는 표현 18가지만 알아봐요.</>;
}

/**
 * 직접 만든 글꼴로 글을 써 보는 입력칸.
 * 색을 입히는 것은 글꼴이다. 여기의 스크립트는 글꼴을 늦게 받는 일과 보기를 채우는 일만 한다.
 * 그래서 스크립트가 꺼져 있어도 물들고, "표시 켜기"와 "상자 좁히기"는 CSS 만으로 움직인다.
 */
export function FontEditor() {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const draft = useRef<HTMLTextAreaElement>(null);
  const narrow = useRef<HTMLInputElement>(null);
  const [sample, setSample] = useState<Sample | null>(FIRST);
  const font = useFontNear(root);

  const pick = (next: Sample) => {
    if (draft.current) draft.current.value = next.text;
    if (narrow.current) narrow.current.checked = next.isNarrow;
    setSample(next);
  };

  return (
    <figure ref={root} className="sangtu-lab my-8 border border-hairline" aria-label="상투어를 알아보는 글꼴로 직접 써 보기" data-font={font}>
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        글을 고쳐 보세요. 밑줄과 색은 글꼴 파일이 입혀요
      </figcaption>
      <div className="needs-script flex flex-wrap gap-2 border-b border-hairline px-4 py-3">
        {SAMPLES.map((item) => (
          <button key={item.name} type="button" className="stage-control sangtu-pick" aria-pressed={sample === item} onClick={() => pick(item)}>{item.name}</button>
        ))}
      </div>
      <div className="sangtu-desk">
        <label htmlFor={`${id}-draft`} className="sr-only">직접 써 보기</label>
        <textarea ref={draft} id={`${id}-draft`} className="sangtu-type" rows={8} defaultValue={FIRST.text} onInput={() => setSample(null)}
          spellCheck={false} autoComplete="off" autoCapitalize="off" aria-describedby={`${id}-status`} />
      </div>
      <div className="flex flex-wrap gap-x-6 border-t border-hairline px-4 py-1 text-[15px] text-on-surface">
        <label className="sangtu-switch"><input type="checkbox" autoComplete="off" name="mark" defaultChecked />표시 켜기</label>
        <label className="sangtu-switch"><input ref={narrow} type="checkbox" autoComplete="off" name="narrow" />상자 좁히기</label>
      </div>
      <p role="status" id={`${id}-status`} className="min-h-24 border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant">
        <Status font={font} sample={sample} />
      </p>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        쓴 글은 이 화면에만 있고 어디로도 보내지 않아요. 글꼴 이름은 Sangtu Mark예요. <a className="prose-link" href="https://github.com/yangheeryu/Gowun-Dodum" target="_blank" rel="noopener noreferrer">고운돋움</a>을 줄이고 규칙을 넣어 고쳤고, SIL 오픈 폰트 라이선스 1.1을 따라요(<a className="prose-link" href={FONT_LICENSE}>라이선스 전문</a>).
      </p>
    </figure>
  );
}
