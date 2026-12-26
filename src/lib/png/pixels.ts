/** 풀어 둔 줄에서 점 하나의 빨강·초록·파랑·알파를 읽는다. 화면을 거치지 않으므로 투명한 점의 색도 파일에 적힌 그대로다. */
import { bitsPerPixel, type Bytes, PngError, type PngFile } from "./file";
import { breather, type Pass, passesOf, unpackRows } from "./rows";

export interface OpenedPng extends PngFile {
  rows: Bytes;
}

/** 값은 0부터 max 까지. 팔레트는 색으로 바꿔 읽는다 */
export interface Pixel {
  r: number;
  g: number;
  b: number;
  a: number;
}

export async function openPng(file: PngFile): Promise<OpenedPng> {
  return { ...file, rows: await unpackRows(file) };
}

export const maxOf = ({ header }: PngFile) => (header.colour === 3 ? 255 : 2 ** header.depth - 1);
const chunkOf = (file: PngFile, type: string) => file.chunks.find((chunk) => chunk.type === type)?.data;
const word = (bytes: Uint8Array, at: number) => (bytes[at] << 8) | bytes[at + 1];

/**
 * 줄의 시작 자리와 가로 차례를 받아 점을 읽는 함수를 만든다.
 * 점이 1,600만 개까지라 부를 때마다 새로 만들지 않고 pixel 하나에 덮어 쓴다.
 */
export function readerOf(file: OpenedPng, pixel: Pixel): (row: number, x: number) => void {
  const { rows, header } = file;
  const { depth, colour } = header;
  const max = maxOf(file);
  const step = bitsPerPixel(header) >> 3;
  const small = (row: number, x: number) => (rows[row + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & (2 ** depth - 1);
  const sample = depth === 16 ? (row: number, i: number) => word(rows, row + i * 2) : depth === 8 ? (row: number, i: number) => rows[row + i] : small;
  const clear = chunkOf(file, "tRNS");
  if (colour === 3) {
    const palette = chunkOf(file, "PLTE");
    if (!palette) throw new PngError("색 표가 빠진 PNG라 읽지 못했어요. 숨은 색이 있는지 알 수 없어요.");
    return (row, x) => {
      const index = sample(row, x);
      if (index * 3 + 2 >= palette.length) throw new PngError("색 표에 없는 번호가 적혀 있어 읽지 못했어요. 숨은 색이 있는지 알 수 없어요.");
      pixel.r = palette[index * 3];
      pixel.g = palette[index * 3 + 1];
      pixel.b = palette[index * 3 + 2];
      pixel.a = clear?.[index] ?? 255;
    };
  }
  if (colour === 6 && depth === 8) return (row, x) => {
    const at = row + x * step;
    pixel.r = rows[at];
    pixel.g = rows[at + 1];
    pixel.b = rows[at + 2];
    pixel.a = rows[at + 3];
  };
  const isGray = colour === 0 || colour === 4;
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colour];
  /** 투명으로 정한 색 하나(tRNS). 알파 채널이 없는 그림에만 있다 */
  const key = clear && channels % 2 === 1 ? Array.from({ length: channels }, (_, i) => word(clear, i * 2)) : null;
  return (row, x) => {
    const at = x * channels;
    pixel.r = sample(row, at);
    pixel.g = isGray ? pixel.r : sample(row, at + 1);
    pixel.b = isGray ? pixel.r : sample(row, at + 2);
    if (colour === 4 || colour === 6) pixel.a = sample(row, at + channels - 1);
    else pixel.a = key && pixel.r === key[0] && (isGray || (pixel.g === key[1] && pixel.b === key[2])) ? 0 : max;
  };
}

/** 모든 점을 한 번씩 찾아간다. visit 는 줄의 시작 자리와 줄 안의 차례를 받는다 */
export async function eachPixel(file: PngFile, visit: (row: number, x: number) => void): Promise<void> {
  const breathe = breather();
  for (const pass of passesOf(file.header)) for (let y = 0; y < pass.height; y++) {
    const row = pass.at + y * (pass.stride + 1) + 1;
    for (let x = 0; x < pass.width; x++) visit(row, x);
    if (y % 32 === 0) await breathe();
  }
}

/** 그림의 (x, y) 를 읽는 함수. 인터레이스면 그 점이 든 벌을 찾는다 */
export function pointReader(file: OpenedPng): (x: number, y: number) => Pixel {
  const pixel: Pixel = { r: 0, g: 0, b: 0, a: 0 };
  const read = readerOf(file, pixel);
  const passes = passesOf(file.header);
  const holds = (pass: Pass, x: number, y: number) => x >= pass.x0 && y >= pass.y0 && (x - pass.x0) % pass.dx === 0 && (y - pass.y0) % pass.dy === 0;
  return (x, y) => {
    const pass = passes.length === 1 ? passes[0] : passes.find((one) => holds(one, x, y))!;
    read(pass.at + ((y - pass.y0) / pass.dy) * (pass.stride + 1) + 1, (x - pass.x0) / pass.dx);
    return { ...pixel };
  };
}
