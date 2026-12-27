/** 그림 자료(IDAT)를 풀어 줄마다 필터를 되돌리고, 다시 필터를 걸어 싼다. */
import { bitsPerPixel, type Bytes, MAX_PIXELS, MAX_RAW_MB, PngError, type PngFile, type PngHeader } from "./file";

/** 한 벌의 줄들. 인터레이스가 아니면 하나, 맞으면 일곱까지다 */
export interface Pass {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  /** 첫 줄이 시작하는 자리. 줄마다 맨 앞 한 바이트는 필터 번호다 */
  at: number;
  /** 필터 번호를 뺀 한 줄의 바이트 수 */
  stride: number;
}

const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];
const PAUSE_MS = 40;
const BROKEN = "그림 자료가 깨져 있어 끝까지 읽지 못했어요. 숨은 색이 있는지 알 수 없어요.";

export function passesOf(header: PngHeader): Pass[] {
  let at = 0;
  return (header.interlaced ? ADAM7 : [[0, 0, 1, 1]]).flatMap(([x0, y0, dx, dy]) => {
    const width = Math.ceil((header.width - x0) / dx);
    const height = Math.ceil((header.height - y0) / dy);
    if (width <= 0 || height <= 0) return [];
    const pass = { x0, y0, dx, dy, width, height, at, stride: Math.ceil((width * bitsPerPixel(header)) / 8) };
    at += (pass.stride + 1) * height;
    return [pass];
  });
}

/** 오래 걸리는 셈 사이사이에 화면이 움직일 틈을 준다 */
export function breather() {
  let last = performance.now();
  return async () => {
    if (performance.now() - last < PAUSE_MS) return;
    await new Promise((done) => setTimeout(done));
    last = performance.now();
  };
}

async function inflate(parts: readonly Bytes[], size: number): Promise<Bytes> {
  const out = new Uint8Array(size);
  const reader = new Blob([...parts]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  let at = 0;
  try {
    for (let step = await reader.read(); !step.done; step = await reader.read()) {
      if (at + step.value.length > size) throw new PngError(BROKEN);
      out.set(step.value, at);
      at += step.value.length;
    }
  } catch {
    await reader.cancel().catch(() => {});
    throw new PngError(BROKEN);
  }
  if (at !== size) throw new PngError(BROKEN);
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const pa = Math.abs(b - c);
  const pb = Math.abs(a - c);
  const pc = Math.abs(a + b - c - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** 필터가 짐작한 값. 왼쪽 a, 위 b, 왼쪽 위 c */
function guess(type: number, a: number, b: number, c: number): number {
  switch (type) {
    case 1: return a;
    case 2: return b;
    case 3: return (a + b) >> 1;
    case 4: return paeth(a, b, c);
    default: return 0;
  }
}

/** 줄의 앞쪽부터 되돌린다. 앞에서 되돌린 값이 다음 짐작의 재료라 제자리에서 바꾼다(우리가 방금 만든 사본이다) */
async function unfilter(raw: Bytes, passes: readonly Pass[], step: number): Promise<void> {
  const breathe = breather();
  for (const { at, stride, height } of passes) {
    for (let y = 0; y < height; y++) {
      const row = at + y * (stride + 1) + 1;
      const up = y > 0 ? row - stride - 1 : -1;
      const type = raw[row - 1];
      if (type > 4) throw new PngError(BROKEN);
      if (type > 0) for (let i = 0; i < stride; i++) {
        const a = i >= step ? raw[row + i - step] : 0;
        const b = up < 0 ? 0 : raw[up + i];
        const c = up < 0 || i < step ? 0 : raw[up + i - step];
        raw[row + i] += guess(type, a, b, c);
      }
      if (y % 32 === 0) await breathe();
    }
  }
}

const stepOf = (header: PngHeader) => Math.max(1, bitsPerPixel(header) >> 3);

/** 필터를 되돌린 줄들. 줄 맨 앞의 필터 번호는 다시 쌀 때 쓰려고 남긴다 */
export async function unpackRows({ header, chunks }: PngFile): Promise<Bytes> {
  const passes = passesOf(header);
  const last = passes.at(-1)!;
  const size = last.at + (last.stride + 1) * last.height;
  const measure = `${header.width.toLocaleString("ko-KR")}×${header.height.toLocaleString("ko-KR")}점`;
  if (header.width * header.height > MAX_PIXELS) throw new PngError(`그림이 ${measure}이라 점이 너무 많아요. 브라우저가 멈출 수 있어 읽지 않았어요.`);
  if (size > MAX_RAW_MB * 1024 * 1024) {
    throw new PngError(`그림이 ${measure}이라 압축을 풀면 ${MAX_RAW_MB}MB를 넘어요. 브라우저가 멈출 수 있어 읽지 않았어요.`);
  }
  const raw = await inflate(chunks.filter(({ type }) => type === "IDAT").map(({ data }) => data), size);
  await unfilter(raw, passes, stepOf(header));
  return raw;
}

/** 줄마다 원래 쓰던 필터를 다시 걸고 압축한다 */
export async function packRows(header: PngHeader, rows: Bytes): Promise<Bytes> {
  const step = stepOf(header);
  const breathe = breather();
  const out = new Uint8Array(rows.length);
  for (const { at, stride, height } of passesOf(header)) {
    for (let y = 0; y < height; y++) {
      const row = at + y * (stride + 1) + 1;
      const up = y > 0 ? row - stride - 1 : -1;
      const type = (out[row - 1] = rows[row - 1]);
      for (let i = 0; i < stride; i++) {
        const a = i >= step ? rows[row + i - step] : 0;
        const b = up < 0 ? 0 : rows[up + i];
        const c = up < 0 || i < step ? 0 : rows[up + i - step];
        out[row + i] = rows[row + i] - guess(type, a, b, c);
      }
      if (y % 32 === 0) await breathe();
    }
  }
  const packed = new Blob([out]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}
