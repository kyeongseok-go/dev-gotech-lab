/** 투명한 점에 남은 색을 세고, 지우고, 눈에 보이게 그린다. */
import { bitsPerPixel, type Bytes, PngError, readPng, writePng } from "./file";
import { eachPixel, maxOf, type OpenedPng, openPng, type Pixel, pointReader, readerOf } from "./pixels";
import { packRows } from "./rows";

export interface Findings {
  total: number;
  /** 알파가 0인 점 */
  clear: number;
  /** 알파가 0인데 빨강·초록·파랑 가운데 하나라도 0이 아닌 점 */
  coloured: number;
  /** 알파가 0인 점들의 서로 다른 색(8비트로 센 것) */
  colours: number;
  /** 불투명도가 5%보다 낮지만 0은 아닌 점. 눈에는 거의 안 보인다 */
  faint: number;
  /** 그림 말고 함께 든 묶음의 이름 */
  extras: string[];
  tail: number;
}

const PICTURE_CHUNKS = ["IHDR", "PLTE", "tRNS", "IDAT", "IEND"];
/** 불투명도가 이보다 낮으면 거의 안 보이는 점으로 친다. 8비트면 알파 1~12다 */
const FAINT_SHARE = 0.05;
const blank = (): Pixel => ({ r: 0, g: 0, b: 0, a: 0 });

export async function inspectPng(file: OpenedPng): Promise<Findings> {
  const pixel = blank();
  const read = readerOf(file, pixel);
  const max = maxOf(file);
  /** 24비트 색마다 한 비트 */
  const seen = new Uint8Array(1 << 21);
  let [clear, coloured, colours, faint] = [0, 0, 0, 0];
  await eachPixel(file, (row, x) => {
    read(row, x);
    if (pixel.a > 0) {
      if (pixel.a < max * FAINT_SHARE) faint++;
      return;
    }
    clear++;
    if (pixel.r || pixel.g || pixel.b) coloured++;
    const colour = (Math.round((pixel.r / max) * 255) << 16) | (Math.round((pixel.g / max) * 255) << 8) | Math.round((pixel.b / max) * 255);
    if (seen[colour >> 3] & (1 << (colour & 7))) return;
    seen[colour >> 3] |= 1 << (colour & 7);
    colours++;
  });
  const extras = [...new Set(file.chunks.map(({ type }) => type).filter((type) => !PICTURE_CHUNKS.includes(type)))];
  return { total: file.header.width * file.header.height, clear, coloured, colours, faint, extras, tail: file.tail };
}

export type Verdict = "opaque" | "clean" | "flat" | "left";

/** 투명한 점의 색이 한 가지뿐이면 그림이 숨을 수 없다. 두 가지부터는 사람이 보고 정한다 */
export function verdictOf({ clear, coloured, colours }: Findings): Verdict {
  if (clear === 0) return "opaque";
  if (coloured === 0) return "clean";
  return colours === 1 ? "flat" : "left";
}

/** 색 번호를 쓰는 그림: 지울 번호를 하나로 모으고 그 색과 알파를 0으로 바꾼다. 알파가 cut 보다 작으면 지운다 */
async function cleanPalette(file: OpenedPng, cut: number): Promise<OpenedPng> {
  const { depth } = file.header;
  const alphas = file.chunks.find(({ type }) => type === "tRNS")?.data ?? new Uint8Array();
  const target = alphas.findIndex((alpha) => alpha < cut);
  const rows = file.rows.slice();
  const mask = 2 ** depth - 1;
  await eachPixel(file, (row, x) => {
    const at = row + ((x * depth) >> 3);
    const shift = 8 - depth - ((x * depth) & 7);
    if (alphas[(rows[at] >> shift) & mask] < cut) rows[at] = (rows[at] & ~(mask << shift)) | (target << shift);
  });
  const chunks = file.chunks.map((chunk) => {
    if (chunk.type === "PLTE") return { ...chunk, data: chunk.data.map((value, i) => (alphas[Math.floor(i / 3)] < cut ? 0 : value)) };
    return chunk.type === "tRNS" ? { ...chunk, data: chunk.data.map((alpha) => (alpha < cut ? 0 : alpha)) } : chunk;
  });
  return { ...file, chunks, rows };
}

async function cleanSamples(file: OpenedPng, cut: number): Promise<OpenedPng> {
  const pixel = blank();
  const read = readerOf(file, pixel);
  const step = bitsPerPixel(file.header) >> 3;
  const rows = file.rows.slice();
  await eachPixel(file, (row, x) => {
    read(row, x);
    if (pixel.a < cut) rows.fill(0, row + x * step, row + (x + 1) * step);
  });
  return { ...file, rows };
}

/** 남긴 점의 색과 투명도가 원본과 모두 같고, 지운 점은 색과 알파가 모두 0인지 견준다 */
async function isSameToEye(before: OpenedPng, after: OpenedPng, cut: number): Promise<boolean> {
  const [was, now] = [blank(), blank()];
  const [readWas, readNow] = [readerOf(before, was), readerOf(after, now)];
  let wrong = 0;
  await eachPixel(before, (row, x) => {
    readWas(row, x);
    readNow(row, x);
    const kept = was.a < cut ? 0 : 1;
    if (now.a !== was.a * kept || now.r !== was.r * kept || now.g !== was.g * kept || now.b !== was.b * kept) wrong++;
  });
  return wrong === 0;
}

export interface Cleaned {
  bytes: Bytes;
  file: OpenedPng;
}

/**
 * 투명한 점의 색을 0으로 바꾼 새 파일. faintToo 면 거의 안 보이는 점도 완전히 투명하게 지운다. 다른 묶음은 그대로 옮긴다.
 * 만든 파일을 처음부터 다시 풀어 원본과 견주고, 보이는 점이 하나라도 다르면 내주지 않는다.
 */
export async function cleanPng(file: OpenedPng, faintToo = false): Promise<Cleaned> {
  if (file.header.colour === 0 || file.header.colour === 2) throw new PngError("이 형식은 투명한 색이 한 가지뿐이라 지울 그림이 없어요.");
  const cut = faintToo ? maxOf(file) * FAINT_SHARE : 1;
  const { header, chunks, rows } = await (file.header.colour === 3 ? cleanPalette(file, cut) : cleanSamples(file, cut));
  const packed = await packRows(header, rows);
  const first = chunks.findIndex(({ type }) => type === "IDAT");
  const bytes = writePng(chunks.flatMap((chunk, i) => (i === first ? [{ type: "IDAT", data: packed }] : chunk.type === "IDAT" ? [] : [chunk])));
  const reopened = await openPng(readPng(bytes));
  if (!(await isSameToEye(file, reopened, cut))) throw new PngError("지운 파일을 다시 풀어 보니 보이는 점이 원본과 달라요. 잘못된 파일을 드리지 않으려고 멈췄어요.");
  return { bytes, file: reopened };
}

export interface Picture {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
}

/** 화면에 보일 크기로 줄인 그림. opaque 면 알파를 모두 최대로 올려 숨은 색까지 보여 준다 */
export function drawPng(file: OpenedPng, maxSide: number, opaque: boolean): Picture {
  const { header } = file;
  const scale = Math.min(1, maxSide / Math.max(header.width, header.height));
  const width = Math.max(1, Math.round(header.width * scale));
  const height = Math.max(1, Math.round(header.height * scale));
  const at = pointReader(file);
  const toByte = 255 / maxOf(file);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const { r, g, b, a } = at(Math.min(header.width - 1, Math.floor((x + 0.5) / scale)), Math.min(header.height - 1, Math.floor((y + 0.5) / scale)));
    data.set([r * toByte, g * toByte, b * toByte, opaque ? 255 : a * toByte], (y * width + x) * 4);
  }
  return { width, height, data };
}
