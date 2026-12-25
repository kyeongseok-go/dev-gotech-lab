"use client";

import { type ReactNode, useState } from "react";
import { type BoxId, canRecover, explainRipple, METHODS, type Pkg, type Place, PLACE_WORDS, RECOVERIES, RECOVERY_NOTE, RIPPLE_NOTE, rippleScene, type RippleState, UV_VERSIONS, WAYS } from "@/lib/uv-ripple";
import { RadioChips } from "./radio-chips";

const START: RippleState = { version: "0.14.0", method: "hardlink", way: "in-place", isEdited: false, recovery: null };

/* 그림의 자리. 위는 지금 환경, 가운데는 창고, 아래는 새 환경이고 alpha 는 왼쪽, beta 는 오른쪽이다 */
const PLACE_X: Record<Pkg, number> = { alpha: 96, beta: 264 };
const ROOM = { now: { top: 8, tag: 80, word: 48, knot: 184 }, new: { top: 268, tag: 300, word: 340, knot: 220 } } as const;
const BOX: Record<BoxId, { x: number; half: number; name: string }> = {
  shared: { x: 180, half: 58, name: "같은 파일" },
  alpha: { x: 96, half: 46, name: "alpha 파일" },
  beta: { x: 264, half: 46, name: "beta 파일" },
};
const HOLE = 34;
const roomOf = (place: Place) => ROOM[place.id.startsWith("now") ? "now" : "new"];
/** 이름표의 뾰족한 쪽이 그림 가운데를 본다 */
const facing = (pkg: Pkg) => (pkg === "alpha" ? 1 : -1);
/** 고친 자리에서 창고로, 창고에서 나머지로 번지는 순서(초) */
const wait = (seconds: number) => ({ "--wait": `${seconds}s` }) as React.CSSProperties;
const waitOf = (place: Place) => wait(place.id === "now-alpha" ? 0 : 0.45);

/** 이름표를 상자에 묶은 끈. 창고에서 치워진 예전 상자는 환경 안에 남아 있다 */
function Cord({ place, isLater }: { place: Place; isLater: boolean }) {
  if (place.holds === "own") return null;
  const { tag, knot } = roomOf(place);
  const side = facing(place.pkg);
  const start = PLACE_X[place.pkg] + HOLE * side;
  if (place.holds === "leftover") return <path d={`M${start} ${tag}Q${start + 14 * side} ${tag + 12} ${180 - 20 * side} ${tag}`} className="mark-line" />;
  const { x, half } = BOX[place.holds];
  const end = place.holds === "shared" ? x - (half - 12) * side : x + (half - 12) * side;
  const bend = tag < knot ? 1 : -1;
  const line = `M${start} ${tag}C${start + 26 * side} ${tag + 38 * bend} ${end + 14 * side} ${knot - 34 * bend} ${end} ${knot}`;
  return (
    <>
      <path d={line} className="ink-line" strokeDasharray={isLater ? "3 5" : undefined} />
      <circle cx={end} cy={knot} r="3" className="ink-fill" />
      {place.isChanged && <path d={line} className="mark-line uv-stain" style={wait(place.id === "now-alpha" ? 0.1 : 0.35)} />}
    </>
  );
}

function CargoBox({ x, y, half, height, isChanged, isLoose = false, delay = 0, children }: { x: number; y: number; half: number; height: number; isChanged: boolean; isLoose?: boolean; delay?: number; children?: ReactNode }) {
  const size = { x: x - half, y, width: half * 2, height };
  return (
    <>
      <rect {...size} className="ink-line frame-paper" strokeDasharray={isLoose ? "4 4" : undefined} />
      {isChanged && <rect {...size} fill="url(#uv-hatch)" className="mark-line uv-stain" style={wait(delay)} />}
      {height > 50 && <path d={`M${x - 7} ${y}v13h14v-13`} className="ink-line frame-paper" />}
      {children}
    </>
  );
}

/** 환경의 한 자리. 하드링크면 이름표만, 아니면 이름표가 붙은 자기 상자가 있다 */
function Spot({ place, state }: { place: Place; state: RippleState }) {
  const { tag, word } = roomOf(place);
  const { pkg, holds, isChanged } = place;
  const x = PLACE_X[pkg];
  const isNew = place.id.startsWith("new");
  const isLater = isNew && !state.isEdited;
  const [changed, kept] = isNew && state.recovery ? [PLACE_WORDS.stillChanged, PLACE_WORDS.restored] : [PLACE_WORDS.changed, PLACE_WORDS.kept];
  const shape = "M-44 -14H28L44 0 28 14H-44Z";
  const isPencilled = place.id === "now-alpha" && isChanged;
  return (
    <g data-place={place.id} className="uv-spot" data-later={isLater || undefined}>
      {holds === "own" && <CargoBox x={x} y={tag - 24} half={56} height={48} isChanged={isChanged} isLoose={state.method === "clone" && !isChanged} />}
      <g transform={`translate(${x} ${tag})`}>
        <g transform={`scale(${facing(pkg)} 1)`}>
          <path d={shape} className="ink-line frame-paper" />
          {isChanged && <path d={shape} fill="url(#uv-hatch)" className="mark-line uv-stain" style={waitOf(place)} />}
          <circle cx={HOLE} r="3" className="ink-line frame-paper" />
        </g>
        <text x={-6 * facing(pkg)} y="5" textAnchor="middle" className="stage-text uv-halo">{pkg}</text>
      </g>
      {isPencilled && <path d="M50 64l-5-12-13-13-7 7 13 13zM45 52l-7 7" className="mark-line frame-paper uv-stain" />}
      {state.isEdited && <text key={String(isChanged)} x={x} y={word} textAnchor="middle" className="stage-text uv-word" data-changed={isChanged || undefined} style={waitOf(place)}>{isChanged ? changed : kept}</text>}
    </g>
  );
}

function Warehouse({ boxes }: { boxes: ReturnType<typeof rippleScene>["boxes"] }) {
  return (
    <>
      <path d="M12 126h8v128h-8zM340 126h8v128h-8z" className="ink-line frame-paper" />
      <path d="M16 134v112M344 134v112" className="ink-line" strokeDasharray="2 6" />
      <rect x="12" y="234" width="336" height="7" className="uv-plank" />
      <path d="M20 241v11l14-11zM340 241v11l-14-11z" className="uv-plank" />
      <text x="28" y="146" className="stage-text">창고(캐시)</text>
      {boxes.map(({ id, isChanged }) => {
        const { x, half, name } = BOX[id];
        return (
          <CargoBox key={id} x={x} y={170} half={half} height={64} isChanged={isChanged} delay={0.2}>
            <text x={x} y={isChanged ? 203 : 210} textAnchor="middle" className="stage-text uv-halo">{name}</text>
            {isChanged && <text x={x} y="221" textAnchor="middle" className="stage-text uv-halo uv-word" data-changed style={wait(0.2)}>{PLACE_WORDS.changed}</text>}
          </CargoBox>
        );
      })}
    </>
  );
}

function Scene({ state }: { state: RippleState }) {
  const { boxes, places } = rippleScene(state);
  const isLater = !state.isEdited;
  const leftovers = places.filter(({ holds }) => holds === "leftover");
  // 예전 상자를 둘이 함께 쥐고 있으면 가운데 하나, 혼자면 자기 상자로 그린다
  const isSharedLeftover = leftovers.length === 2 && state.version === "0.14.0";
  const shown = places.map((place): Place => (place.holds === "leftover" && !isSharedLeftover ? { ...place, holds: "own" } : place));
  return (
    <svg viewBox="0 0 360 390" aria-hidden className="uv-ripple">
      <defs><pattern id="uv-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v6" className="uv-hatch" /></pattern></defs>
      <rect x="8" y={ROOM.now.top} width="344" height="104" className="ink-line uv-room" />
      <rect x="8" y={ROOM.new.top} width="344" height="114" className="ink-line uv-room" strokeDasharray={isLater ? "4 5" : undefined} />
      <text x="20" y="27" className="stage-text">지금 환경</text>
      <text x="20" y="370" className="stage-text">{state.recovery ? "다시 깐 환경" : isLater ? "새 환경 (고친 뒤에 깔아요)" : "새 환경 (고친 뒤에 깔았어요)"}</text>
      <Warehouse boxes={boxes} />
      {isSharedLeftover && <CargoBox x={180} y={ROOM.now.tag - 20} half={20} height={40} isChanged />}
      {shown.map((place) => <Cord key={place.id} place={place} isLater={isLater && place.id.startsWith("new")} />)}
      {shown.map((place) => <Spot key={place.id} place={place} state={state} />)}
    </svg>
  );
}

/** 하드링크가 "같은 파일의 이름표"라는 것을, 한 자리를 고쳐서 번지는 범위로 본다 */
export function EditRipple() {
  const [state, setState] = useState(START);
  // 조건을 바꾸면 고치기 전으로 돌아가 새로 시험한다
  const change = (part: Partial<RippleState>) => setState((old) => ({ ...old, isEdited: false, recovery: null, ...part }));

  return (
    <figure className="my-8 border border-hairline" aria-label="파일 하나를 고치면 어디까지 번지는지 보기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">alpha의 파일 하나만 고치고 나머지 세 자리를 보세요</figcaption>
      <div className="needs-script flex flex-wrap gap-x-10 gap-y-4 px-4 pt-4">
        <RadioChips legend="uv 버전" options={UV_VERSIONS.map((value) => ({ value, name: value }))} picked={state.version} onPick={(version) => change({ version })} />
        <RadioChips legend="까는 방식" options={METHODS} picked={state.method} onPick={(method) => change({ method })} />
        <RadioChips legend="고치는 방법" options={WAYS} picked={state.way} onPick={(way) => change({ way })} />
      </div>
      <div className="needs-script px-4 pt-4">
        <button type="button" className="stage-control uv-go" onClick={() => change({ isEdited: !state.isEdited })}>{state.isEdited ? "고치기 전으로" : "alpha의 파일 고치기"}</button>
      </div>
      <Scene state={state} />
      <p role="status" className="min-h-24 border-t border-hairline px-4 py-4 text-[15px] leading-[1.75] text-on-surface-variant sm:min-h-16">{explainRipple(state)}</p>
      <noscript>
        <p className="px-4 pb-4 text-[15px] leading-relaxed text-on-surface-variant">여기서 alpha의 파일을 제자리에서 고치면 이렇게 돼요. {explainRipple({ ...START, isEdited: true })}</p>
      </noscript>
      {canRecover(state) && (
        <div className="border-t border-hairline px-4 py-4">
          <RadioChips legend="되돌리는 방법" options={RECOVERIES} picked={state.recovery} onPick={(recovery) => change({ isEdited: true, recovery })} />
          <p className="mt-3 text-sm leading-relaxed text-on-surface-muted">{RECOVERY_NOTE}</p>
        </div>
      )}
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{RIPPLE_NOTE}</p>
    </figure>
  );
}
