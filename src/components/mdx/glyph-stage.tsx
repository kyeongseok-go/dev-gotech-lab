"use client";

import { useId, useState } from "react";
import { OUTLINES } from "@/lib/font-outlines";
import { spanOf, stepsOf, type View, type Word, WORDS } from "@/lib/font-rules";

/** 글꼴 좌표에서 칸의 위쪽 끝과 높이. y 는 아래로 갈수록 커진다 */
const TOP = -900;
const HEIGHT = 1160;
/** 밑줄의 위쪽 끝과 두께. 만든 글꼴의 값 그대로다 */
const BAR = { y: 130, height: 60 };
/** 줄의 처음을 나타내는 빈 칸의 폭. 글꼴에는 없고 도판에만 있다 */
const EDGE = 560;
const NODE = 24;

const codeOf = (char: string) => char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0");
const widthOf = (char: string) => OUTLINES[char]?.width ?? 0;
/** 앞이 비어 있는 낱말에는 줄의 처음 칸을 하나 붙인다 */
const lineWidth = (word: Word) => (spanOf(word)[0] === 0 ? EDGE : 0) + [...word.text].reduce((sum, char) => sum + widthOf(char), 0);
/** 낱말이 바뀌어도 글자 크기가 같도록 가장 긴 낱말에 맞춘다 */
const WIDEST = Math.max(...WORDS.map(lineWidth));

/** 윤곽을 이루는 점. 명령마다 마지막 좌표가 곡선 위의 점이다 */
function nodesOf(path: string): { x: number; y: number }[] {
  return (path.match(/[MLQ][^A-Z]+/g) ?? []).map((command) => {
    const [x, y] = (command.match(/-?\d+/g) ?? []).slice(-2).map(Number);
    return { x, y };
  });
}

/** 글자 한 칸. 윤곽과 점, 까만 글자, 밑줄을 겹쳐 두고 단계마다 보일 것만 켠다 */
function Tile({ char, isTarget, isLooked, hasNodes, order }: { char: string; isTarget: boolean; isLooked: boolean; hasNodes: boolean; order: number }) {
  const { width, path } = OUTLINES[char];
  return (
    <div className="glyph-tile" data-target={isTarget || undefined} data-looked={isLooked || undefined} style={{ flexGrow: width, "--order": order } as React.CSSProperties}>
      <svg viewBox={`0 ${TOP} ${width} ${HEIGHT}`} className="block w-full">
        <path d={`M0 0H${width}`} className="glyph-guide" />
        {isTarget && <rect x="-4" y={BAR.y} width={width + 8} height={BAR.height} className="glyph-bar" />}
        <path d={path} transform="scale(1 -1)" className="glyph-shape" />
        {hasNodes && (
          <g className="glyph-nodes" transform="scale(1 -1)">
            {nodesOf(path).map(({ x, y }, i) => <rect key={i} x={x - NODE / 2} y={y - NODE / 2} width={NODE} height={NODE} />)}
          </g>
        )}
        {char !== " " && <text x={width / 2} y="-330" textAnchor="middle" className="glyph-code">{codeOf(char)}</text>}
      </svg>
      <span className="glyph-name">{char === " " ? "␣" : char}{isTarget && <span className="glyph-suffix">.hl</span>}</span>
    </div>
  );
}

function Line({ word, view }: { word: Word; view: View }) {
  const [from, to] = spanOf(word);
  const looked = view === "before" ? from - 1 : view === "after" ? to : null;
  return (
    <div aria-hidden className="glyph-scene">
      <div className="glyph-line" data-view={view} style={{ width: `${(lineWidth(word) / WIDEST) * 100}%` }}>
        {from === 0 && <div className="glyph-tile glyph-edge" data-looked={looked === -1 || undefined} style={{ flexGrow: EDGE }}><span className="glyph-name">처음</span></div>}
        {[...word.text].map((char, i) => (
          <Tile key={`${word.id}-${i}`} char={char} isTarget={i >= from && i < to} isLooked={i === looked} hasNodes={view === "outline"} order={i - from} />
        ))}
      </div>
    </div>
  );
}

/** 자바스크립트가 꺼져 있을 때 보이는 낱말마다의 마지막 모습과 전체 단계 */
function AllSteps() {
  return WORDS.map((word) => (
    <div key={word.id} className="border-t border-hairline px-4 py-3 text-[15px] leading-relaxed text-on-surface-variant">
      <p className="font-semibold text-on-surface">{word.text}</p>
      <Line word={word} view={stepsOf(word).at(-1)?.view ?? "plain"} />
      <ol className="ml-5 list-decimal">
        {stepsOf(word).map(({ view, title, body }) => <li key={view}><strong className="text-on-surface">{title}</strong> {body}</li>)}
      </ol>
    </div>
  ));
}

/** 글자 번호가 규칙 표를 지나 물든 글자가 되기까지 한 단계씩 넘겨 보는 도판 */
export function GlyphStage() {
  const group = useId();
  const [word, setWord] = useState<Word>(WORDS[0]);
  const [index, setIndex] = useState(0);
  const steps = stepsOf(word);
  const last = steps.length - 1;
  const { view, title, body, table, isStop } = steps[index];

  const choose = (next: Word) => {
    setWord(next);
    setIndex(0);
  };
  // 끝에 닿은 버튼도 초점을 잃지 않게 disabled 대신 여기서 막는다
  const go = (to: number) => setIndex(Math.min(last, Math.max(0, to)));

  return (
    <figure className="my-8 border border-hairline" aria-label="글자가 규칙 표를 지나 물드는 과정">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        같은 글자라도 앞뒤에 따라 갈려요. <span className="needs-script">낱말을 골라 한 단계씩 넘겨 보세요</span>
      </figcaption>
      <fieldset className="needs-script flex flex-wrap gap-2 px-4 pt-3">
        <legend className="sr-only">규칙 표에 넣을 낱말 고르기</legend>
        {WORDS.map((item) => (
          <label key={item.id} className="pick-chip">
            <input type="radio" autoComplete="off" name={`${group}-word`} className="sr-only" checked={word === item} onChange={() => choose(item)} />
            {item.text}
          </label>
        ))}
      </fieldset>
      <div className="needs-script"><Line word={word} view={view} /></div>
      <div className="needs-script">
        <div className="flex items-center gap-2 border-y border-hairline px-4 py-2">
          <span className="mr-auto font-code text-sm tabular text-on-surface-muted"><span className="text-do-primary">{index + 1}/{steps.length}</span> {table}</span>
          <button type="button" className="stage-control" onClick={() => go(index - 1)} aria-disabled={index === 0} aria-label="이전 단계">←</button>
          <button type="button" className="stage-control" onClick={() => go(index + 1)} aria-disabled={index === last} aria-label="다음 단계">→</button>
        </div>
        <div aria-live="polite" aria-atomic="true" data-testid="glyph-now" className="min-h-44 px-4 py-4 sm:min-h-32">
          <p className={`text-lg font-semibold ${isStop ? "text-do-primary" : "text-on-surface"}`}>{title}{isStop && <span className="ml-3 text-sm">규칙에 걸렸어요</span>}</p>
          <p className="mt-1 text-[15px] leading-[1.75] text-on-surface-variant">{body}</p>
        </div>
      </div>
      <noscript><AllSteps /></noscript>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        글자는 만든 글꼴에서 꺼낸 실제 윤곽이고, 색과 밑줄 자리도 글꼴에 든 값이에요. 글자 번호는 앞의 U+를 뺐고, 모양 이름은 읽기 쉽게 바꿨어요. 순서는 이해하기 쉽게 한 줄로 폈어요. 실제 엔진은 글자마다 규칙을 맞춰 봐요.
      </p>
    </figure>
  );
}
