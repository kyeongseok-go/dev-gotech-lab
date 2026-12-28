"use client";

import { useState } from "react";
import { CHECKS, explainRoute, PHONE_APPS, preflight, REACH_NAMES, REACH_ORDER, ROUTE_NOTE, type Reach } from "@/lib/phone-dive";

const PLACE_ART: Record<Reach, React.ReactNode> = {
  phone: (
    <>
      <rect x="22" y="4" width="28" height="52" rx="5" className="ink-line frame-paper" />
      <path d="M32 9h8" className="ink-line" />
      <rect x="27" y="16" width="18" height="26" className="ink-soft" />
      <path d="M30 22h12M30 27h8" className="ink-line" />
      <circle cx="36" cy="49" r="2" className="ink-line" />
    </>
  ),
  computer: (
    <>
      <rect x="12" y="12" width="48" height="30" className="ink-line frame-paper" />
      <rect x="17" y="17" width="38" height="20" className="ink-soft" />
      <path d="M5 50h62l-5-8H10z" className="ink-line frame-paper" />
    </>
  ),
  outside: (
    <>
      <rect x="14" y="10" width="44" height="46" className="ink-line frame-paper" />
      <path d="M22 20h28M22 29h28M22 38h28" className="ink-line" />
      <path d="M22 47h6M34 47h16" className="ink-line" />
      <circle cx="47" cy="20" r="1.5" className="mark-fill" />
    </>
  ),
};

/** 앱과 연결할 AI를 고르면 내 화면이 어디까지 가는지 보여 준다 */
export function PhoneRoutes() {
  const [picked, setPicked] = useState(0);
  const [brainOf, setBrainOf] = useState<readonly number[]>(PHONE_APPS.map(() => 0));
  const app = PHONE_APPS[picked];
  const brain = app.brains[brainOf[picked]];
  const reach = REACH_ORDER.indexOf(brain.reach);
  const rows = [
    ["드는 돈", brain.cost],
    ["만든 사람이 적어 둔 말", brain.note],
    ["필요한 것", app.needs],
    ["받는 곳", app.install],
  ];

  return (
    <figure className="my-8 border border-hairline" aria-label="앱과 AI에 따라 내 화면이 가는 곳">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        앱을 고르고 연결할 AI를 바꿔 보세요. 내 화면은 어디까지 갈까요?
      </figcaption>

      <fieldset className="grid grid-cols-3">
        <legend className="sr-only">앱 고르기</legend>
        {PHONE_APPS.map(({ name, phone }, i) => (
          <label key={name} className="lineup-card">
            <input type="radio" autoComplete="off" name="phone-app" className="sr-only" checked={picked === i} onChange={() => setPicked(i)} />
            <span className="block text-[15px] font-semibold text-on-surface">{name}</span>
            <span className="block text-[13px] text-on-surface-muted">{phone}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="border-t border-hairline px-4 py-4">
        <legend className="sr-only">연결할 AI 고르기</legend>
        <p aria-hidden className="mb-2 text-[15px] text-on-surface-variant">연결할 AI</p>
        <div className="flex flex-wrap gap-2">
          {app.brains.map(({ name }, i) => (
            <label key={name} className="pick-chip">
              <input type="radio" autoComplete="off" name="phone-brain" className="sr-only" checked={brainOf[picked] === i} onChange={() => setBrainOf(brainOf.map((old, at) => (at === picked ? i : old)))} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <div aria-hidden className="phone-route" data-reach={reach}>
        {REACH_ORDER.map((place, i) => (
          <span key={place} className="phone-place" data-lit={i <= reach || undefined} data-end={i === reach || undefined}>
            <svg viewBox="0 0 72 60">{PLACE_ART[place]}</svg>
            <span className="phone-place-name">{REACH_NAMES[place]}</span>
          </span>
        ))}
        <span className="phone-token" style={{ transform: `translateX(${reach * 100}%)` }}>
          <svg viewBox="0 0 30 22">
            <rect x="1" y="1" width="28" height="20" className="mark-fill" />
            <path d="M6 8h18M6 13h11" className="stage-on-mark-line" />
          </svg>
        </span>
      </div>

      <p aria-live="polite" className="border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface">
        {explainRoute(app, brain)}
      </p>

      <dl className="grid border-t border-hairline sm:grid-cols-2">
        {rows.map(([term, value]) => (
          <div key={term} className="phone-fact">
            <dt className="text-[13px] text-on-surface-muted">{term}</dt>
            <dd className="mt-0.5 text-[15px] leading-relaxed text-on-surface">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        {ROUTE_NOTE} 주홍색 쪽지가 내 화면이에요.
      </p>
    </figure>
  );
}

/** 깔기 전에 다섯 가지를 스스로 확인하는 표 */
export function PreflightCheck() {
  const [done, setDone] = useState<readonly string[]>([]);
  const { isReady, text } = preflight(done);
  const toggle = (id: string) => setDone(done.includes(id) ? done.filter((other) => other !== id) : [...done, id]);

  return (
    <figure className="my-8 border border-hairline" aria-label="깔기 전 확인표">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        깔기 전에 다섯 가지를 확인해 보세요. 챙긴 것에 표시하면 남은 것을 알려 드려요.
      </figcaption>
      <ul className="m-0 list-none p-0">
        {CHECKS.map(({ id, ask, why }) => (
          <li key={id} className="border-b border-hairline">
            <label className="preflight-row">
              <input type="checkbox" autoComplete="off" className="preflight-box" checked={done.includes(id)} onChange={() => toggle(id)} />
              <span>
                <span className="block text-[15px] font-semibold text-on-surface">{ask}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-on-surface-muted">{why}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="px-4 py-4 text-[15px] leading-relaxed text-on-surface" data-ready={isReady || undefined}>
        <strong className={isReady ? "text-on-surface" : "text-do-primary"}>{done.length}/{CHECKS.length}</strong> {text}
      </p>
    </figure>
  );
}
