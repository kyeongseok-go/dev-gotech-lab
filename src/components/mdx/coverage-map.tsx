"use client";

import { useEffect, useRef } from "react";
import { type Pair, pairOf, SIDE, type TestResult } from "@/lib/rattle";

/** 칸 하나를 2픽셀로 그려 고해상도 화면에서도 흐리지 않게 한다 */
const SCALE = 2;
const SIZE = SIDE * SCALE;
const MARK = 9;

const originOf = ([a, b]: Pair) => ({ x: a * SCALE, y: (SIDE - 1 - b) * SCALE });

function drawMark(ctx: CanvasRenderingContext2D, { input, isPass }: TestResult, colors: { ink: string; mark: string; paper: string }) {
  const corner = originOf(input);
  const [x, y] = [corner.x + SCALE / 2, corner.y + SCALE / 2];
  ctx.lineWidth = isPass ? 3 : 5;
  ctx.strokeStyle = isPass ? colors.ink : colors.mark;
  ctx.fillStyle = colors.paper;
  ctx.beginPath();
  if (isPass) {
    ctx.arc(x, y, MARK, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(x - MARK, y - MARK);
    ctx.lineTo(x + MARK, y + MARK);
    ctx.moveTo(x + MARK, y - MARK);
    ctx.lineTo(x - MARK, y + MARK);
  }
  ctx.stroke();
  // 표시는 크게 그려도 확인한 칸은 이 한 칸뿐이다
  ctx.fillStyle = isPass ? colors.ink : colors.mark;
  ctx.fillRect(corner.x, corner.y, SCALE, SCALE);
}

interface CoverageMapProps {
  results: readonly TestResult[];
  /** 모든 칸을 볼 때만 넘긴다. 없으면 틀린 칸을 숨긴다 */
  wrong: readonly number[] | null;
  onPick: (input: Pair) => void;
}

/** 가로 a, 세로 b 인 65,536칸 지도. 누르는 자리는 덤이고, 같은 일을 옆의 막대와 버튼으로도 할 수 있다 */
export function CoverageMap({ results, wrong, onPick }: CoverageMapProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const draw = () => {
      // 색 토큰은 CSS 가 계산한 값을 읽는다(.coverage-map 참고)
      const { color: ink, outlineColor: mark, borderTopColor: paper } = getComputedStyle(canvas);
      ctx.clearRect(0, 0, SIZE, SIZE);
      if (wrong) {
        ctx.fillStyle = paper;
        ctx.fillRect(0, 0, SIZE, SIZE);
        ctx.fillStyle = mark;
        for (const cell of wrong) {
          const { x, y } = originOf(pairOf(cell));
          ctx.fillRect(x, y, SCALE, SCALE);
        }
        // 틀린 칸 위에서도 실패한 테스트가 보이게 한다
        for (const result of results) drawMark(ctx, result, { ink, mark: ink, paper });
        return;
      }
      for (const result of results) drawMark(ctx, result, { ink, mark, paper });
    };
    draw();
    // 밝기를 바꾸면 같은 그림을 새 색으로 다시 그린다
    const observer = new MutationObserver(draw);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [results, wrong]);

  const pick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const cell = (ratio: number) => Math.min(SIDE - 1, Math.max(0, Math.floor(ratio * SIDE)));
    onPick([cell((e.clientX - box.left) / box.width), SIDE - 1 - cell((e.clientY - box.top) / box.height)]);
  };

  return (
    <div className="coverage-frame">
      <span aria-hidden className="coverage-b">b</span>
      <div className="coverage-plate">
        <canvas ref={ref} width={SIZE} height={SIZE} aria-hidden onClick={pick} className="coverage-map" />
        {wrong && <span key={wrong.length} aria-hidden className="coverage-cover" />}
      </div>
      <span aria-hidden className="coverage-a"><span>0</span><span>a</span><span>255</span></span>
    </div>
  );
}
