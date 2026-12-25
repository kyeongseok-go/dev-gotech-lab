"use client";

import { type ReactNode, useState } from "react";
import { type Broken, BROKEN_CHOICES, brokenName, type CardKind, CARDS, connect, explain, FIRST_CARD_ALT, keptCards, type Mode, MODE_NAMES, STATES } from "@/lib/first-card";
import { RadioChips } from "./radio-chips";

const FACES: Record<CardKind, ReactNode> = {
  stranger: <><circle cx="16" cy="16" r="13" className="ink-line" /><path d="M12 12.5a4 4 0 1 1 5.6 3.7c-1.2.5-1.6 1.2-1.6 2.6M16 22.6v.4" className="ink-line" /></>,
  home: <><path d="M3 15L16 4l13 11M7 12.5V28h18V12.5" className="ink-line" /><path d="M13 28v-8h6v8" className="ink-line" /></>,
  issuer: <><path d="M12 4h8l-1.5 11H25v6H7v-6h6.5z" className="ink-line" /><path d="M6 27h20" className="ink-line" /></>,
};

/** 열쇠 머리의 모양이 카드마다 다르다: 동그라미, 네모, 세모 */
const KEY_HEADS: Record<CardKind, ReactNode> = {
  stranger: <circle cx="7" cy="8" r="5" className="mark-line" />,
  home: <rect x="2" y="3" width="10" height="10" className="ink-line" />,
  issuer: <path d="M12 8L2 2.5v11z" className="ink-line" />,
};

const Face = ({ kind }: { kind: CardKind }) => <svg viewBox="0 0 32 32" aria-hidden className="first-card-face">{FACES[kind]}</svg>;
const Key = ({ kind }: { kind: CardKind }) => (
  <svg viewBox="0 0 32 16" aria-hidden className="first-card-key">
    {KEY_HEADS[kind]}
    <path d="M12 8h18M24 8v5M29 8v4" className={kind === "stranger" ? "mark-line" : "ink-line"} />
  </svg>
);

function Card({ index, isTorn = false, children }: { index: number; isTorn?: boolean; children: ReactNode }) {
  const { owner, kind } = CARDS[index];
  return (
    <div className="first-card" data-torn={isTorn || undefined}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="first-card-paper">
        <path d={isTorn ? "M0 0H50L56 9 50 17 64 21 61 31 77 33 76 43 100 47V100H0Z" : "M0 0H100V100H0Z"} />
      </svg>
      <Face kind={kind} />
      <Key kind={kind} />
      <span className="first-card-owner">{owner}</span>
      {children}
    </div>
  );
}

/** 도착한 그대로의 카드 세 장. 열쇠를 읽는 자리는 어떤 상태에서도 움직이지 않는다 */
function Received({ broken }: { broken: Broken }) {
  return (
    <>
      <p className="first-card-head"><span className="first-card-pin">열쇠는 여기서</span><span>받은 카드</span></p>
      <div className="first-card-row">
        {CARDS.map(({ owner }, i) => (
          <Card key={owner} index={i} isTorn={broken === i}>
            <span className="first-card-note">{broken === i ? <strong>못 읽음</strong> : `${i}번`}</span>
          </Card>
        ))}
      </div>
    </>
  );
}

/** 못 읽는 카드를 정리한 목록. 자리 세 칸은 그대로 있고 남은 카드가 앞 칸부터 채운다 */
function Sorted({ mode, broken }: { mode: Mode; broken: Broken }) {
  const kept = keptCards(mode, broken);
  return (
    <>
      <p className="first-card-head"><span className="first-card-pin">이름은 여기서</span><span>정리한 목록</span></p>
      <div className="first-card-row first-card-sorted" data-stopped={!kept || undefined}>
        {CARDS.map(({ owner }, slot) => <span key={owner} data-slot={slot} className="first-card-slot" style={{ gridColumn: slot + 1 }}>{slot}번 자리</span>)}
        {CARDS.map(({ owner }, i) => {
          const slot = kept?.indexOf(i) ?? -1;
          const hasMoved = slot >= 0 && slot !== i;
          return (
            <div key={owner} data-sorted={i} data-gone={slot < 0 || undefined} className="first-card-move" style={{ gridColumn: i + 1, "--back": slot < 0 ? 0 : i - slot } as React.CSSProperties}>
              <Card index={i}>
                <span className="first-card-note" data-moved={hasMoved || undefined}>
                  {hasMoved ? <><span>원래 {i}번 →</span> <strong>지금 {slot}번</strong></> : <><span>그대로</span> <span>{i}번</span></>}
                </span>
              </Card>
            </div>
          );
        })}
        {!kept && <strong className="first-card-stop">여기서 멈췄어요</strong>}
      </div>
    </>
  );
}

const kindOf = (owner: string) => CARDS.find((card) => card.owner === owner)!.kind;

function Result({ mode, broken, isLate }: { mode: Mode; broken: Broken; isLate: boolean }) {
  const result = connect(mode, broken);
  return (
    <div key={`${mode}-${broken}`} data-testid="first-card-result" className="first-card-result" data-late={isLate || undefined}>
      {result ? (
        <>
          <p><span>열쇠</span><strong>{result.key}</strong><Key kind={kindOf(result.key)} /></p>
          <p className="first-card-verdict" data-mixed={result.isMixedUp || undefined}>
            <span aria-hidden>{result.isMixedUp ? "≠" : "="}</span>{result.isMixedUp ? "주인이 달라요" : "주인이 같아요"}
          </p>
          <p><span>이름</span><strong>{result.name}</strong><Face kind={kindOf(result.name)} /></p>
        </>
      ) : <p className="first-card-cut"><strong>연결을 끊었어요</strong></p>}
    </div>
  );
}

function StateTable({ states }: { states: typeof STATES }) {
  return (
    <table>
      <thead><tr><th scope="col">못 읽을 카드</th><th scope="col">코드</th><th scope="col">열쇠</th><th scope="col">이름</th><th scope="col">설명</th></tr></thead>
      <tbody>
        {states.map(({ mode, broken }) => {
          const result = connect(mode, broken);
          return (
            <tr key={`${mode}-${broken}`}><td>{brokenName(broken)}</td><td>{MODE_NAMES[mode]}</td><td>{result?.key ?? "연결 끊음"}</td><td>{result?.name ?? "연결 끊음"}</td><td>{explain(mode, broken)}</td></tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** 한 장을 못 읽게 만들고 고치기 전과 후의 코드를 견준다 */
export function FirstCard() {
  const [broken, setBroken] = useState<Broken>(null);
  const [mode, setMode] = useState<Mode>("before");
  // 카드가 옮겨 간 뒤에 결과를 보여 준다. 처음 그릴 때는 기다리지 않는다
  const [isTouched, setIsTouched] = useState(false);
  const change = (update: () => void) => {
    setIsTouched(true);
    update();
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="못 읽는 카드를 고르면 열쇠와 이름의 주인이 어떻게 되는지 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">한 장을 못 읽게 만들어 보세요</figcaption>
      <p className="px-4 pt-3 text-[15px] leading-relaxed text-on-surface-variant">
        <strong className="text-on-surface">이해를 돕는 그림이에요.</strong> 실제 인증서나 에어드롭을 다루지 않아요.
      </p>
      <div className="needs-script flex flex-wrap gap-x-10 gap-y-4 px-4 pt-4">
        <RadioChips legend="못 읽을 카드" options={BROKEN_CHOICES.map((value) => ({ value, name: brokenName(value) }))} picked={broken} onPick={(value) => change(() => setBroken(value))} />
        <RadioChips legend="코드" options={(["before", "after"] as const).map((value) => ({ value, name: MODE_NAMES[value] }))} picked={mode} onPick={(value) => change(() => setMode(value))} />
      </div>
      <div aria-hidden className="first-card-scene">
        <Received broken={broken} />
        <Sorted mode={mode} broken={broken} />
      </div>
      <p className="sr-only">{FIRST_CARD_ALT}</p>
      <Result mode={mode} broken={broken} isLate={isTouched && keptCards(mode, broken) !== null} />
      <p role="status" className="min-h-28 px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-16">{explain(mode, broken)}</p>
      <noscript>
        <div className="trial-all first-card-all overflow-x-auto"><StateTable states={STATES.filter((state) => state.broken === 0)} /></div>
      </noscript>
      <details className="trial-all first-card-all">
        <summary>모든 상태를 표로 보기</summary>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="여덟 가지 상태"><StateTable states={STATES} /></div>
      </details>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        같은 주인인지까지만 보여 줘요. 믿을지는 그다음에 따로 정해요. 그림은 카드가 세 장이지만, Calif의 에어드롭 시연에서는 못 읽는 카드 뒤에 진짜 인증서 한 장만 있었어요.
      </p>
    </figure>
  );
}
