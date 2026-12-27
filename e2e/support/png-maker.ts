/**
 * 시험용 PNG 를 만든다. 사이트의 해독기(src/lib/png)와 코드를 나눠 쓰지 않아야 서로를 확인할 수 있어 따로 짰다.
 * 모든 표본은 0..최댓값 정수로 받고, 줄마다 필터를 0→4 로 돌려 쓴다.
 */
import { crc32, deflateSync } from "node:zlib";

export interface Made {
  width: number;
  height: number;
  depth: 1 | 2 | 4 | 8 | 16;
  colour: 0 | 2 | 3 | 4 | 6;
  interlaced?: boolean;
  /** (x, y) 의 표본들. 색 형식의 채널 수만큼 */
  at: (x: number, y: number) => number[];
  /** IDAT 앞에 넣을 묶음 */
  before?: [string, Uint8Array][];
  after?: [string, Uint8Array][];
  /** IDAT 를 이 크기로 나눈다 */
  split?: number;
  tail?: Uint8Array;
}

export const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as const;
const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

export function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function packRow(samples: number[], depth: number): Buffer {
  if (depth === 16) return Buffer.from(samples.flatMap((s) => [s >> 8, s & 255]));
  if (depth === 8) return Buffer.from(samples);
  const out = Buffer.alloc(Math.ceil((samples.length * depth) / 8));
  samples.forEach((s, i) => { out[(i * depth) >> 3] |= s << (8 - depth - ((i * depth) & 7)); });
  return out;
}

const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c;
  const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

function filterRow(row: Buffer, prev: Buffer, bpp: number, type: number): Buffer {
  const guess = (i: number) => {
    const [a, b, c] = [i >= bpp ? row[i - bpp] : 0, prev[i], i >= bpp ? prev[i - bpp] : 0];
    return [0, a, b, (a + b) >> 1, paeth(a, b, c)][type];
  };
  return Buffer.from([type, ...row.map((value, i) => (value - guess(i)) & 255)]);
}

export function makePng(made: Made): Uint8Array<ArrayBuffer> {
  const { width, height, depth, colour, interlaced = false, at, split = Infinity } = made;
  const bpp = Math.max(1, (CHANNELS[colour] * depth) / 8);
  const rows: Buffer[] = [];
  for (const [x0, y0, dx, dy] of interlaced ? ADAM7 : [[0, 0, 1, 1]]) {
    if (x0 >= width || y0 >= height) continue;
    let prev: Buffer | null = null;
    for (let y = y0; y < height; y += dy) {
      const samples: number[] = [];
      for (let x = x0; x < width; x += dx) samples.push(...at(x, y));
      const row = packRow(samples, depth);
      rows.push(filterRow(row, prev ?? Buffer.alloc(row.length), bpp, rows.length % 5));
      prev = row;
    }
  }
  const packed = deflateSync(Buffer.concat(rows));
  const idat: Buffer[] = [];
  for (let i = 0; i < packed.length; i += split) idat.push(chunk("IDAT", packed.subarray(i, Math.min(packed.length, i + split))));
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([depth, colour, 0, 0, interlaced ? 1 : 0], 8);
  const parts = [
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head),
    ...(made.before ?? []).map(([type, data]) => chunk(type, data)), ...idat,
    ...(made.after ?? []).map(([type, data]) => chunk(type, data)), chunk("IEND", new Uint8Array()), made.tail ?? new Uint8Array(),
  ];
  return new Uint8Array(Buffer.concat(parts));
}

/** 왼쪽은 보이고 오른쪽은 투명한데 색이 남은 8비트 RGBA */
export const leakyPng = (width = 24, height = 16, extra: Partial<Made> = {}) =>
  makePng({ width, height, depth: 8, colour: 6, at: (x, y) => [x * 9 & 255, y * 13 & 255, (x * y) & 255, x < width / 2 ? 255 : 0], ...extra });
