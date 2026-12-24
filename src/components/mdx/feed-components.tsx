import type { ComponentProps, ReactNode } from "react";
import type { Callout } from "./callout";
import type { FlowSteps } from "./flow-steps";

type CalloutProps = ComponentProps<typeof Callout>;
const CALLOUT_LABEL: Record<NonNullable<CalloutProps["type"]>, string> = { info: "정보", warning: "주의", tip: "팁" };

function FeedCallout({ type = "info", children }: CalloutProps) {
  return (
    <blockquote>
      <p><strong>{CALLOUT_LABEL[type] ?? CALLOUT_LABEL.info}</strong></p>
      {children}
    </blockquote>
  );
}

function FeedFlowSteps({ title, actors, steps }: ComponentProps<typeof FlowSteps>) {
  return (
    <>
      <p><strong>{title}</strong></p>
      <ol>
        {steps.map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>{" "}
            ({step.from === step.to ? `${actors[step.from]} 안에서` : `${actors[step.from]} → ${actors[step.to]}`})
            <br />
            {step.body}
            {step.data && <><br />오가는 것: {step.data}</>}
          </li>
        ))}
      </ol>
    </>
  );
}

/**
 * RSS 본문에서 MDX 컴포넌트를 대신하는 글. 리더에서는 스크립트와 꾸밈이 동작하지 않는다.
 * mdx-content.tsx 에 컴포넌트를 더하면 여기에도 더한다. 공개 글이 여기 없는 컴포넌트를 쓰면 빌드가 실패한다.
 */
export function feedComponents(postUrl: string) {
  /** 만져야 뜻이 통하는 도판: 안에 든 글은 살리고, 도판 자리에는 안내와 원문 링크를 둔다 */
  const interactive = (name: string) =>
    function FeedFigureNote({ children }: { children?: ReactNode }) {
      return (
        <>
          {children}
          <p>만져 보는 도판({name})은 사이트에서 볼 수 있어요. <a href={postUrl}>원문에서 보기</a></p>
        </>
      );
    };

  return {
    Callout: FeedCallout,
    FlowSteps: FeedFlowSteps,
    ClickStage: interactive("클릭 한 번을 그림으로 보기"),
    ProductLineup: interactive("프로그램마다 내 화면이 가는 길"),
    GlanceLab: interactive("화면을 보는 간격과 놓치는 알림"),
    ApprovalLab: interactive("승인 창이 숨은 지시를 막는지 시험하기"),
    PickleStage: interactive("피클에게 맡긴 일이 흘러가는 길"),
    SeesLab: interactive("내 정보가 누구에게 보이는지 확인하기"),
    ConsentLab: interactive("결제 금액이 바뀌면 다시 묻는지 확인하기"),
    CompareErrands: interactive("맡길 일에 따라 먼저 시도해 볼 서비스 찾기"),
    CompareGround: interactive("세 서비스가 어디까지 닿는지 그린 지도"),
    CompareStops: interactive("세 서비스가 멈추고 묻는 자리"),
    CoverageLab: interactive("테스트가 확인한 칸과 확인하지 않은 칸"),
    ContractLab: interactive("계약을 바꾸면 어떤 구현이 통과하는지 확인하기"),
    TrustLayers: interactive("Rattle의 증명이 닿는 층과 믿어야 하는 층"),
  };
}
