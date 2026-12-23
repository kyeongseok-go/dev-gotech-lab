import { formatDateDot } from "@/lib/format";

/** 자료를 어떻게 모았고 언제 확인했는지 */
export function MapNote({ checkedOn }: { checkedOn: string }) {
  return (
    <section aria-labelledby="how-collected" className="mt-20 grid grid-cols-12 gap-x-6 gap-y-4 border-t border-on-surface pt-5 md:mt-28">
      <h2 id="how-collected" className="col-span-12 type-title text-on-surface lg:col-span-4">자료를 모은 방식</h2>
      <div className="col-span-12 max-w-2xl space-y-3 type-body text-on-surface-variant lg:col-span-8">
        <p>AI 에이전트가 공식 문서, 요금 페이지, 저장소를 읽어 모았고, 도구마다 출처와 확인한 날짜를 적었어요. 가장 최근에 확인한 날은 {formatDateDot(checkedOn)}이에요.</p>
        <p>확인하지 못한 항목은 비우거나 확인하지 못했다고 적었어요. 만든 쪽만 말한 내용은 따로 표시했고, 점수를 매기거나 순위를 정하지 않아요.</p>
        <p>가격과 약관은 자주 바뀌니, 결정하기 전에 출처를 한 번 더 확인해 주세요.</p>
      </div>
    </section>
  );
}
