import type { Pen, Tone } from "@/lib/graph/home-scene";

/** 이보다 좁으면 눈금 숫자를 그리지 않는다(home-graph.css 의 분기와 같다) */
const NOTE_MIN_WIDTH = 560;

interface Tones extends Record<Tone, string> {
  /** 점 크기 배율. 좁은 화면에서 작아진다 */
  dot: number;
  font: string;
}
const TONES: readonly Tone[] = ["ink", "muted", "accent", "paper", "board", "edge", "grid", "shadow"];

/** home-graph.css 의 --km-* 토큰을 지금 테마 값으로 읽는다 */
export function readTones(el: HTMLElement): Tones {
  const css = getComputedStyle(el);
  const colors = Object.fromEntries(TONES.map((t) => [t, css.getPropertyValue(`--km-${t}`).trim()])) as Record<Tone, string>;
  return { ...colors, dot: Number(css.getPropertyValue("--km-dot")) || 1, font: css.fontFamily };
}

export function canvasPen(ctx: CanvasRenderingContext2D, tones: Tones, width: number): Pen {
  return {
    stroke: (lines, tone, alpha, width) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = tones[tone];
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const line of lines) line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    },
    fill: (line, tone, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = tones[tone];
      ctx.beginPath();
      line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.fill();
    },
    dot: ({ x, y }, size, tone, alpha, isSquare) => {
      const r = size * tones.dot;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = tones[tone];
      if (isSquare) return ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    },
    note: ({ x, y }, text, alpha) => {
      if (width < NOTE_MIN_WIDTH) return;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = tones.ink;
      ctx.font = `${(14 * width) / 1000}px ${tones.font}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x, y);
    },
  };
}
