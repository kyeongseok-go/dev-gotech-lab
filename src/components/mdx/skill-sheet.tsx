import { type CondId, SHEETS } from "@/lib/skill-bench";

/** 한 조건의 빵집 첫 화면 두 번. 본문 그림(mdx-content.tsx 의 img)과 같은 틀이고, 자리를 미리 잡게 크기를 적는다 */
export function SkillSheet({ cond }: { cond: CondId }) {
  const { src, width, height, alt } = SHEETS[cond];
  return (
    <figure className="lab-fig my-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="block h-auto w-full border border-hairline" src={src} width={width} height={height} alt={alt} loading="lazy" decoding="async" />
      {/* 대체 글과 같은 글이라 낭독기에는 한 번만 읽힌다 */}
      <figcaption aria-hidden className="lab-fig-cap mt-3 block border-t border-hairline pt-2 text-sm text-on-surface-muted">{alt}</figcaption>
    </figure>
  );
}
