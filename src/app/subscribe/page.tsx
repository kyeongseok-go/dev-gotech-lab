import type { Metadata } from "next";
import { SubscribeForm } from "@/components/subscribe-form";
import { PageHeading } from "@/components/section/page-heading";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = pageMetadata({
  title: "구독",
  description: "새 글과 서비스 업데이트를 이메일로 받아보세요.",
  path: "/subscribe",
});

export default function SubscribePage() {
  return (
    <main className="pt-28 md:pt-32 pb-24 px-[var(--gutter)] max-w-[84rem] mx-auto">
      <PageHeading
        eyebrow="Newsletter · Subscribe"
        size="xl"
        title={
          <>
            소식 <span className="marker">받기</span>.
          </>
        }
        lead={
          <>
            <span className="text-em">AI 실험 결과</span>, 개발 기록, 새 서비스 업데이트를
            이메일로 보내드립니다. 스팸 없이, 의미 있는 내용만.
          </>
        }
      />
      <div className="max-w-3xl">
        <div className="cta-atmos p-8 md:p-12">
          <SubscribeForm />
          <p className="mt-6 font-code text-xs text-on-surface-muted">
            구독은 언제든 해지할 수 있습니다.
          </p>
        </div>
      </div>
    </main>
  );
}
