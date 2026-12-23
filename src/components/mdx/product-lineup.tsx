"use client";

import { useState } from "react";

const DIR = "/images/blog/skydive";

interface Product {
  name: string;
  by: string;
  /** 밝은 화면용, 어두운 화면용 순서. 원본을 색이나 비율 변경 없이 쓴다 */
  logo: { light: string; dark: string; width: number; height: number };
  video: boolean;
  /** 화면 사진과 함께 버튼 목록을 기본으로 보내는가 */
  list: boolean;
  /** 내 컴퓨터에서 도는 모델을 고를 수 있는가 */
  local: boolean;
  facts: { sees: string; aims: string; stop: string };
}

const PRODUCTS: Product[] = [
  {
    name: "Skydive", by: "OpenAI",
    logo: { light: "openai-light.svg", dark: "openai-dark.svg", width: 143, height: 64 },
    video: true, list: false, local: false,
    facts: { sees: "끊기지 않는 영상", aims: "공식 문서에 설명이 없어요", stop: "Esc 두 번" },
  },
  {
    name: "Freefall", by: "개인 개발자",
    logo: { light: "freefall-light.webp", dark: "freefall-dark.webp", width: 133, height: 30 },
    video: false, list: true, local: true,
    facts: { sees: "판단 한 번마다 사진 1장", aims: "사진 + 버튼 목록 최대 150개", stop: "Esc 두 번" },
  },
  {
    name: "Opensky", by: "개인 개발자",
    logo: { light: "opensky.svg", dark: "opensky.svg", width: 44, height: 44 },
    video: false, list: false, local: true,
    facts: { sees: "판단 한 번마다 사진 1장", aims: "사진. 켜면 버튼 이름도 최대 48개", stop: "Esc 한 번" },
  },
  {
    name: "DeskDive", by: "개인 계정",
    logo: { light: "deskdive-light.webp", dark: "deskdive-dark.webp", width: 137, height: 36 },
    video: false, list: false, local: true,
    facts: { sees: "판단 한 번마다 사진 1장", aims: "사진을 보고 위치를 답해요", stop: "Esc 두 번" },
  },
];

/** 가장 넓은 화면의 길을 덮고도 한 칸이 남는 수 */
const FILM_FRAMES = 12;
const PLACES = ["외부 회사의 모델", "내 컴퓨터의 모델"];

function Logo({ logo }: Pick<Product, "logo">) {
  const { light, dark, ...size } = logo;
  // 바로 옆에 이름을 글로 적으므로 대체 글은 비운다. 두 벌 중 하나만 보인다
  return (
    <span className="flex h-16 items-center justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${DIR}/${light}`} alt="" {...size} className="dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${DIR}/${dark}`} alt="" {...size} className="hidden dark:block" />
    </span>
  );
}

/** 네 프로그램의 로고를 고르면 화면이 모델까지 가는 길이 바뀌는 그림 */
export function ProductLineup() {
  const [picked, setPicked] = useState(0);
  const [wantsLocal, setWantsLocal] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const product = PRODUCTS[picked];
  const isLocal = product.local && wantsLocal;
  const rows = [
    ["화면을 보는 방법", product.facts.sees],
    ["버튼을 찾는 방법", product.facts.aims],
    ["급히 멈추는 키", product.facts.stop],
  ];

  return (
    <figure className="my-8 border border-hairline" aria-label="프로그램마다 내 화면이 가는 길">
      <figcaption className="flex items-center justify-between gap-4 border-b border-hairline px-4 py-2 text-sm font-semibold text-on-surface">
        로고를 눌러 보세요. 내 화면이 어디로 갈까요?
        <button type="button" className="stage-control" onClick={() => setIsPaused(!isPaused)}>{isPaused ? "움직이기" : "멈춤"}</button>
      </figcaption>

      <fieldset className="grid grid-cols-2 sm:grid-cols-4">
        <legend className="sr-only">프로그램 고르기</legend>
        {PRODUCTS.map(({ name, by, logo }, i) => (
          <label key={name} className="lineup-card">
            <input type="radio" autoComplete="off" name="lineup-product" className="sr-only" checked={picked === i} onChange={() => setPicked(i)} />
            <Logo logo={logo} />
            <span className="block text-[15px] font-semibold text-on-surface">{name}</span>
            <span className="block text-[13px] text-on-surface-muted">{by}</span>
          </label>
        ))}
      </fieldset>

      <div aria-hidden className="lineup-scene" data-local={isLocal || undefined} data-paused={isPaused || undefined}>
        <span className="lineup-zone left-4">내 컴퓨터</span>
        <span className="lineup-zone right-4 lineup-outside">외부 회사</span>
        <svg viewBox="0 0 120 84" className="lineup-screen">
          <rect x="1" y="1" width="118" height="70" className="ink-line" />
          <path d="M44 83h32M60 71v12" className="ink-line" />
          <rect x="12" y="12" width="66" height="44" className="ink-soft" />
          <path d="M12 21h66M20 30h42M20 37h32" className="ink-line" />
          <rect x="20" y="44" width="22" height="7" className="mark-fill" />
          <path d="M92 40v17l4.4-4 3.2 6.6 3-1.4-3.2-6.6h6z" className="ink-fill" />
        </svg>
        <span className="lineup-lane" data-video={product.video || undefined} key={product.name}>
          {Array.from({ length: product.video ? FILM_FRAMES : 1 }, (_, i) => (
            <span key={i} className="lineup-frame">
              <svg viewBox="0 0 30 22">
                <rect x="1" y="1" width="28" height="20" className="ink-line frame-paper" />
                <rect x="5" y="13" width="8" height="4" className="mark-fill" />
                <path d="M5 6h16M5 9.5h11" className="ink-line" />
              </svg>
              {product.list && (
                <svg viewBox="0 0 30 22">
                  <rect x="1" y="1" width="28" height="20" className="ink-line frame-paper" />
                  <path d="M10 6h14M10 11h14M10 16h14" className="ink-line" />
                  <path d="M5 6h1.5M5 11h1.5M5 16h1.5" className="mark-line" />
                </svg>
              )}
            </span>
          ))}
        </span>
        <span className="lineup-border" />
        <svg viewBox="0 0 64 64" className="lineup-model">
          <circle cx="32" cy="32" r="29" className="ink-line frame-paper" />
          <circle cx="32" cy="32" r="18" className="ink-line lineup-orbit" />
          <circle cx="32" cy="32" r="6" className="mark-fill" />
        </svg>
        <span className="lineup-model-name">AI 모델</span>
      </div>

      <div className="border-t border-hairline px-4 py-4">
        <fieldset className="flex flex-wrap items-center gap-2" disabled={!product.local}>
          <legend className="mb-2 text-[15px] text-on-surface-variant">AI 모델은 어디서 돌릴까요?</legend>
          {PLACES.map((place, i) => (
            <label key={place} className="pick-chip">
              <input type="radio" autoComplete="off" name="lineup-place" className="sr-only" checked={isLocal === (i === 1)} onChange={() => setWantsLocal(i === 1)} />
              {place}
            </label>
          ))}
        </fieldset>
        <p aria-live="polite" className="mt-3 text-[15px] leading-relaxed text-on-surface">
          {!product.local
            ? "Skydive는 OpenAI의 모델만 써요. 켜 두면 화면이 영상으로 나가요."
            : isLocal
              ? "화면, 음성, 위험 판정 모델까지 모두 내 컴퓨터에서 돌려야 이렇게 돼요. 하나라도 외부에 두면 그쪽으로 나가요."
              : `${product.name}는 오픈소스지만, 외부 모델을 고르면 화면 사진이 그 회사로 가요.`}
        </p>
      </div>

      <dl className="grid border-t border-hairline sm:grid-cols-3">
        {rows.map(([term, value]) => (
          <div key={term} className="border-b border-hairline px-4 py-3 sm:border-b-0 sm:border-r sm:last:border-r-0">
            <dt className="text-[13px] text-on-surface-muted">{term}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold text-on-surface">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        평소 작업 모드를 단순하게 그렸어요. 로고는 각 회사와 개발자의 것이고, 이 글은 어느 곳과도 제휴하지 않았어요.
      </p>
    </figure>
  );
}
