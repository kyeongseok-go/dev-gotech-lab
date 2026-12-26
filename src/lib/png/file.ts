/** PNG 파일을 묶음(chunk)으로 나누고 다시 잇는다. 규격: https://www.w3.org/TR/png-3/ */

export type ColourType = 0 | 2 | 3 | 4 | 6;
export type Bytes = Uint8Array<ArrayBuffer>;

export interface PngHeader {
  width: number;
  height: number;
  depth: 1 | 2 | 4 | 8 | 16;
  colour: ColourType;
  interlaced: boolean;
}

export interface PngFile {
  header: PngHeader;
  /** 파일에 적힌 차례 그대로의 묶음. 그림 자료(IDAT)도 들어 있다 */
  chunks: readonly { type: string; data: Bytes }[];
  /** 그림이 끝난 뒤에 덧붙은 바이트 수 */
  tail: number;
}

/** 읽지 못한 까닭을 사람에게 보일 말로 담는다. 이 오류가 나면 안전하다고 말하지 않는다 */
export class PngError extends Error {}

export const MAX_FILE_MB = 30;
/** 압축을 푼 그림 자료의 상한. 8비트 RGBA 로 1,600만 점쯤이다 */
export const MAX_RAW_MB = 64;
/** 점의 상한. 1비트 그림은 자료가 작아도 점이 5억 개를 넘을 수 있어 따로 막는다 */
export const MAX_PIXELS = 100_000_000;
const MB = 1024 * 1024;
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const CHANNELS: Record<ColourType, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const DEPTHS: Record<ColourType, readonly number[]> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
const BROKEN = "파일이 중간에 끊겼거나 깨져 있어 끝까지 읽지 못했어요. 숨은 색이 있는지 알 수 없어요.";
const KNOWN_CRITICAL = ["IHDR", "PLTE", "IDAT", "IEND"];

export const channelsOf = ({ colour }: PngHeader) => CHANNELS[colour];
export const bitsPerPixel = (header: PngHeader) => channelsOf(header) * header.depth;

const text = (bytes: Uint8Array, at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length));
const uint32 = (bytes: Uint8Array, at: number) => ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crcOf(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** PNG 가 아닌 파일이 무엇인지 앞머리로 알아본다 */
function explainOther(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "JPEG 파일이에요. JPEG에는 투명한 점이 없어서 이 도구로 볼 것이 없어요.";
  if (text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 4) === "WEBP") return "WebP 파일이에요. 이 도구는 PNG만 읽을 수 있어서, 숨은 색이 있는지 알 수 없어요.";
  if (text(bytes, 4, 4) === "ftyp") return "AVIF나 HEIC 같은 파일이에요. 이 도구는 PNG만 읽을 수 있어서, 숨은 색이 있는지 알 수 없어요.";
  return "PNG 파일이 아니에요. 이름이 .png여도 속은 다른 형식일 수 있어요.";
}

function readHeader(data: Bytes): PngHeader {
  const [depth, colour, compression, filter, interlace] = data.subarray(8, 13);
  const header = { width: uint32(data, 0), height: uint32(data, 4), depth, colour, interlaced: interlace === 1 } as PngHeader;
  const isKnown = DEPTHS[header.colour]?.includes(depth) && compression === 0 && filter === 0 && interlace <= 1;
  if (data.length !== 13 || !isKnown || !header.width || !header.height) throw new PngError("규격에 없는 PNG라 읽지 못했어요. 숨은 색이 있는지 알 수 없어요.");
  return header;
}

/**
 * 한 번만 나와야 하는 묶음이 겹치거나 차례가 뒤바뀌면 프로그램마다 투명한 점을 다르게 읽는다.
 * 겹친 tRNS 를 이 도구는 앞의 것으로, Pillow 와 ffmpeg 는 뒤의 것으로 읽었다
 */
function isInOrder(types: readonly string[]): boolean {
  const [palette, clear, picture] = ["PLTE", "tRNS", "IDAT"].map((name) => types.indexOf(name));
  const isSingle = ["IHDR", "PLTE", "tRNS"].every((name) => types.indexOf(name) === types.lastIndexOf(name));
  return isSingle && palette < picture && clear < picture && (clear < 0 || palette < clear);
}

export function readPng(bytes: Bytes): PngFile {
  if (bytes.length > MAX_FILE_MB * MB) throw new PngError(`파일이 ${MAX_FILE_MB}MB보다 커요. 브라우저가 멈출 수 있어 읽지 않았어요.`);
  if (SIGNATURE.some((value, i) => bytes[i] !== value)) throw new PngError(explainOther(bytes));
  const chunks: { type: string; data: Bytes }[] = [];
  let at = SIGNATURE.length;
  while (at + 12 <= bytes.length && chunks.at(-1)?.type !== "IEND") {
    const length = uint32(bytes, at);
    if (at + 12 + length > bytes.length) break;
    if (crcOf(bytes.subarray(at + 4, at + 8 + length)) !== uint32(bytes, at + 8 + length)) throw new PngError(BROKEN);
    chunks.push({ type: text(bytes, at + 4, 4), data: bytes.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
  }
  const types = chunks.map(({ type }) => type);
  if (types.includes("CgBI")) throw new PngError("아이폰 앱에 넣으려고 바꾼 특수한 PNG예요. 아직 못 읽습니다. 숨은 색이 있는지 알 수 없어요.");
  if (types.at(-1) !== "IEND" || types[0] !== "IHDR" || !types.includes("IDAT")) throw new PngError(BROKEN);
  if (types.includes("acTL")) throw new PngError("움직이는 PNG(APNG)예요. 이 형식은 아직 못 읽습니다. 숨은 색이 있는지 알 수 없어요.");
  if (types.some((type) => /^[A-Z]/.test(type) && !KNOWN_CRITICAL.includes(type))) throw new PngError("이 도구가 모르는 필수 묶음이 든 PNG라 읽지 못했어요. 숨은 색이 있는지 알 수 없어요.");
  if (!isInOrder(types)) throw new PngError("묶음의 수나 차례가 규격과 달라, 보는 프로그램마다 다르게 보일 수 있는 PNG예요. 숨은 색이 있는지 알 수 없어요.");
  return { header: readHeader(chunks[0].data), chunks, tail: bytes.length - at };
}

/** 묶음을 이어 파일로 만든다. 그림이 끝난 뒤에 덧붙은 자료는 쓰지 않는다 */
export function writePng(chunks: PngFile["chunks"]): Bytes {
  const out = new Uint8Array(SIGNATURE.length + chunks.reduce((sum, { data }) => sum + data.length + 12, 0));
  const view = new DataView(out.buffer);
  out.set(SIGNATURE);
  let at = SIGNATURE.length;
  for (const { type, data } of chunks) {
    view.setUint32(at, data.length);
    for (let i = 0; i < 4; i++) out[at + 4 + i] = type.charCodeAt(i);
    out.set(data, at + 8);
    view.setUint32(at + 8 + data.length, crcOf(out.subarray(at + 4, at + 8 + data.length)));
    at += data.length + 12;
  }
  return out;
}
