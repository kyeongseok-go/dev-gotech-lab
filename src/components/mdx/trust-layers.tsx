import { TRUST_BASE, TRUST_LAYERS, type TrustLayer } from "@/lib/rattle-trust";

function Layer({ layer, isOpen }: { layer: TrustLayer; isOpen?: boolean }) {
  const { name, what, isProved, body, quote, source } = layer;
  return (
    <details open={isOpen} className="trust-layer" data-proved={isProved || undefined}>
      <summary>
        <span aria-hidden className="trust-rail" />
        <span className="min-w-0 py-3">
          <span className="block font-semibold text-on-surface">{name}</span>
          <span className="block text-sm text-on-surface-muted">{what}</span>
        </span>
        <span className="trust-stamp">{isProved ? "증명됨" : "믿는 것"}</span>
        <span aria-hidden className="trust-hint">열기</span>
      </summary>
      <div className="trust-body">
        <p className="text-[15px] leading-[1.75] text-on-surface-variant">{body}</p>
        <blockquote cite={source.href} className="mt-3 border-l-2 border-on-surface pl-3 text-sm leading-relaxed text-on-surface-variant">
          <span lang="en">{quote}</span>{" "}
          <a href={source.href} target="_blank" rel="noopener noreferrer" className="prose-link whitespace-nowrap">{source.label} 원문</a>
        </blockquote>
      </div>
    </details>
  );
}

/**
 * 소스에서 실제 기계까지 내려가며 어디까지 증명됐는지 눌러 보는 단면도.
 * 네이티브 details 라 스크립트가 없어도, 키보드로도 열린다. 추가 JS 0.
 */
export function TrustLayers() {
  return (
    <figure className="my-8 border border-hairline" aria-label="Rattle의 증명이 닿는 층과 믿어야 하는 층">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        층을 하나씩 눌러 보세요. 증명한 층일까요, 믿어야 하는 층일까요?
      </figcaption>
      <ol>
        {TRUST_LAYERS.map((layer, i) => <li key={layer.name}><Layer layer={layer} isOpen={i === 0} /></li>)}
      </ol>
      <div className="trust-base">
        <Layer layer={TRUST_BASE} />
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        물음표는 아직 열지 않은 층이에요. 열었을 때 이어진 줄은 증명됨, 끊어진 줄은 믿는 것이에요. 2026년 12월 17일 공개된 문서를 제가 여섯 층으로 나눠 그렸고, 증명을 직접 돌려 확인하지는 않았어요. 믿어야 하는 것의 전체 목록은 원문이 더 길어요.
      </p>
    </figure>
  );
}
