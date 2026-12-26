/** 투명 PNG 해설 글: 숨은 색을 찾고 지우는 셈(src/lib/png). 화면 없이 돈다 */
import { type ColourType, PngError, readPng } from "../src/lib/png/file";
import { cleanPng, drawPng, inspectPng, verdictOf } from "../src/lib/png/hidden";
import { maxOf, openPng, pointReader } from "../src/lib/png/pixels";
import { expect, test } from "@playwright/test";
import { chunk, leakyPng, makePng, type Made } from "./support/png-maker";

const open = async (bytes: Uint8Array<ArrayBuffer>) => openPng(readPng(bytes));
const [WIDTH, HEIGHT] = [21, 13];

/** 형식마다 (x, y) 의 표본을 지어내는 법. 왼쪽 위는 보이고, 나머지는 투명하거나 반쯤 비친다 */
const kinds: { name: string; colour: ColourType; depth: Made["depth"] }[] = [
  { name: "RGBA 8비트", colour: 6, depth: 8 }, { name: "RGBA 16비트", colour: 6, depth: 16 },
  { name: "회색+알파 8비트", colour: 4, depth: 8 }, { name: "회색+알파 16비트", colour: 4, depth: 16 },
];
const noise = (x: number, y: number, k: number, max: number) => ((x * 7919 + y * 104729 + k * 1299709) ^ (x * y * 31)) & max;

for (const { name, colour, depth } of kinds) for (const interlaced of [false, true]) {
  test(`${name}${interlaced ? ", 인터레이스" : ""}: 투명한 점의 색을 그대로 읽고, 지운 파일은 보이는 점이 같다`, async () => {
    const max = 2 ** depth - 1;
    const channels = colour === 6 ? 3 : 1;
    const alpha = (x: number, y: number) => (x < 6 ? max : x === 6 ? 1 + noise(x, y, 9, max >> 1) : 0);
    const at = (x: number, y: number) => [...Array.from({ length: channels }, (_, k) => noise(x, y, k, max)), alpha(x, y)];
    const before = await open(makePng({ width: WIDTH, height: HEIGHT, depth, colour, interlaced, at, split: 97 }));
    const point = pointReader(before);
    const each = (check: (x: number, y: number) => void) => { for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) check(x, y); };
    each((x, y) => {
      const [r, g, b] = channels === 3 ? at(x, y) : Array(3).fill(at(x, y)[0]);
      expect(point(x, y), `${x},${y}`).toEqual({ r, g, b, a: alpha(x, y) });
    });
    const found = await inspectPng(before);
    let coloured = 0;
    each((x, y) => { if (alpha(x, y) === 0 && at(x, y).some(Boolean)) coloured++; });
    expect(found).toMatchObject({ total: WIDTH * HEIGHT, clear: (WIDTH - 7) * HEIGHT, coloured });
    expect(verdictOf(found)).toBe("left");

    const { bytes } = await cleanPng(before);
    const after = await open(bytes);
    expect(after.header).toEqual(before.header);
    const cleaned = pointReader(after);
    each((x, y) => expect(cleaned(x, y), `${x},${y}`).toEqual(alpha(x, y) === 0 ? { r: 0, g: 0, b: 0, a: 0 } : point(x, y)));
    expect(verdictOf(await inspectPng(after))).toBe("clean");
  });
}

for (const depth of [1, 2, 4, 8] as const) for (const interlaced of [false, true]) {
  test(`팔레트 ${depth}비트${interlaced ? ", 인터레이스" : ""}: 투명한 번호가 여럿이면 하나로 모으고 색을 지운다`, async () => {
    const size = 2 ** depth;
    const palette = Uint8Array.from({ length: size * 3 }, (_, i) => 40 + ((i * 53) % 200));
    // 짝수 번호는 투명, 홀수 번호는 보인다(맨 끝은 표를 생략해 불투명)
    const clear = Uint8Array.from({ length: size - 1 }, (_, i) => (i % 2 ? 200 : 0));
    const index = (x: number, y: number) => noise(x, y, 0, size - 1);
    const before = await open(makePng({ width: WIDTH, height: HEIGHT, depth, colour: 3, interlaced, at: (x, y) => [index(x, y)], before: [["PLTE", palette], ["tRNS", clear]] }));
    const point = pointReader(before);
    const alpha = (i: number) => clear[i] ?? 255;
    expect(point(3, 4)).toEqual({ r: palette[index(3, 4) * 3], g: palette[index(3, 4) * 3 + 1], b: palette[index(3, 4) * 3 + 2], a: alpha(index(3, 4)) });
    expect(verdictOf(await inspectPng(before))).toBe(depth === 1 ? "flat" : "left");
    const after = await open((await cleanPng(before)).bytes);
    const cleaned = pointReader(after);
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) expect(cleaned(x, y)).toEqual(alpha(index(x, y)) === 0 ? { r: 0, g: 0, b: 0, a: 0 } : point(x, y));
    // 번호의 무늬도 남지 않는다
    const kept = after.chunks.find(({ type }) => type === "PLTE")!.data;
    clear.forEach((value, i) => { if (value === 0) expect([...kept.subarray(i * 3, i * 3 + 3)]).toEqual([0, 0, 0]); });
  });
}

test("투명한 색을 하나 정해 둔 그림(tRNS)은 한 가지 색뿐이라고 말한다", async () => {
  const grey = await open(makePng({ width: 8, height: 8, depth: 4, colour: 0, at: (x) => [x], before: [["tRNS", Uint8Array.of(0, 3)]] }));
  expect(await inspectPng(grey)).toMatchObject({ clear: 8, coloured: 8, isFlat: true });
  const rgb = await open(makePng({ width: 8, height: 8, depth: 8, colour: 2, at: (x) => [x, 9, 9], before: [["tRNS", Uint8Array.of(0, 5, 0, 9, 0, 9)]] }));
  expect(verdictOf(await inspectPng(rgb))).toBe("flat");
  await expect(cleanPng(rgb)).rejects.toThrow(PngError);
});

test("투명한 점이 없는 그림, 이미 깨끗한 그림, 한 가지 색만 남은 그림을 가른다", async () => {
  const of = async (at: Made["at"]) => verdictOf(await inspectPng(await open(makePng({ width: 9, height: 9, depth: 8, colour: 6, at }))));
  expect(await of((x) => [x, x, x, 255])).toBe("opaque");
  expect(await of((x) => (x < 4 ? [9, 9, 9, 255] : [0, 0, 0, 0]))).toBe("clean");
  expect(await of((x) => (x < 4 ? [9, 9, 9, 255] : [255, 255, 255, 0]))).toBe("flat");
  // 흰색과 검은색(0)만으로도 그림이 된다
  expect(await of((x, y) => [y % 2 ? 255 : 0, y % 2 ? 255 : 0, y % 2 ? 255 : 0, 0])).toBe("left");
});

test("16비트의 아랫자리에만 남은 그림도 한 가지 색이라고 하지 않는다", async () => {
  // 8비트로 줄여 보면 모두 같은 색이지만 파일에는 무늬가 적혀 있다
  const file = await open(makePng({ width: 12, height: 9, depth: 16, colour: 6, at: (x, y) => [40000 + x * y, 40000, 40000, x < 4 ? 65535 : 0] }));
  expect(verdictOf(await inspectPng(file))).toBe("left");
});

test("거의 안 보이는 점은 따로 세고 지우지 않는다", async () => {
  const before = await open(makePng({ width: 10, height: 10, depth: 8, colour: 6, at: (x) => [200, 90, 30, x < 3 ? 12 : x < 6 ? 13 : 0] }));
  expect(await inspectPng(before)).toMatchObject({ faint: 30, clear: 40 });
  const { file } = await cleanPng(before);
  expect(pointReader(file)(0, 0)).toEqual({ r: 200, g: 90, b: 30, a: 12 });
  // 함께 지우기를 고르면 12까지만 지우고 13은 그대로 둔다
  const both = await cleanPng(before, true);
  expect(await inspectPng(both.file)).toMatchObject({ faint: 0, clear: 70, coloured: 0 });
  expect(pointReader(both.file)(0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  expect(pointReader(both.file)(3, 0)).toEqual({ r: 200, g: 90, b: 30, a: 13 });
});

test("팔레트 그림에서도 거의 안 보이는 번호를 함께 지울 수 있다", async () => {
  const palette = Uint8Array.of(10, 20, 30, 40, 50, 60, 70, 80, 90);
  const before = await open(makePng({ width: 9, height: 3, depth: 8, colour: 3, at: (x) => [x % 3], before: [["PLTE", palette], ["tRNS", Uint8Array.of(200, 5, 0)]] }));
  expect(pointReader((await cleanPng(before)).file)(1, 0)).toEqual({ r: 40, g: 50, b: 60, a: 5 });
  const { file } = await cleanPng(before, true);
  expect([0, 1, 2].map((x) => pointReader(file)(x, 0).a)).toEqual([200, 0, 0]);
  expect(await inspectPng(file)).toMatchObject({ faint: 0, coloured: 0 });
});

test("색 프로필과 글 묶음은 그대로 옮기고, 그림 뒤에 덧붙은 자료는 옮기지 않는다", async () => {
  const profile = Uint8Array.from({ length: 300 }, (_, i) => i);
  const note = new TextEncoder().encode("Comment\0hello");
  const tail = Uint8Array.of(1, 2, 3, 4, 5);
  const before = await open(leakyPng(24, 16, { before: [["iCCP", profile]], after: [["tEXt", note]], split: 40, tail }));
  expect(await inspectPng(before)).toMatchObject({ extras: ["iCCP", "tEXt"], tail: 5 });
  const { bytes } = await cleanPng(before);
  const after = readPng(bytes);
  expect(after.chunks.map(({ type }) => type)).toEqual(["IHDR", "iCCP", "IDAT", "tEXt", "IEND"]);
  expect(Buffer.from(after.chunks[1].data).equals(Buffer.from(profile))).toBe(true);
  expect(after.tail).toBe(0);
  // CRC 까지 맞는 파일이다
  const again = after.chunks.map(({ type, data }) => chunk(type, data));
  expect(Buffer.concat([Buffer.from(bytes.subarray(0, 8)), ...again]).equals(Buffer.from(bytes))).toBe(true);
});

test("보기용 그림은 비율을 지켜 줄이고, 알파만 올리면 숨은 색이 나온다", async () => {
  const file = await open(leakyPng(40, 20));
  const seen = drawPng(file, 20, false);
  const bared = drawPng(file, 20, true);
  expect([seen.width, seen.height]).toEqual([20, 10]);
  const last = (10 * 20 - 1) * 4;
  expect(seen.data[last + 3]).toBe(0);
  expect([...bared.data.subarray(last, last + 4)]).toEqual([39 * 9 & 255, 19 * 13, (39 * 19) & 255, 255]);
  expect(maxOf(file)).toBe(255);
});

test.describe("못 읽은 파일은 까닭을 말하고 안전하다고 하지 않는다", () => {
  const good = leakyPng();
  const refuse = async (bytes: Uint8Array<ArrayBuffer>, reason: RegExp) => {
    const error = await open(bytes).then(() => null, (thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(PngError);
    expect((error as Error).message).toMatch(reason);
    expect((error as Error).message).not.toMatch(/안전|깨끗/);
  };
  const bytesOf = (...parts: (number[] | string)[]) => new Uint8Array(Buffer.concat(parts.map((part) => Buffer.from(part as string, "latin1"))));

  test("다른 형식", async () => {
    await refuse(bytesOf([0xff, 0xd8, 0xff]), /JPEG/);
    await refuse(bytesOf("RIFF1234WEBPVP8L"), /WebP/);
    await refuse(bytesOf([0, 0, 0, 28], "ftypavif"), /AVIF/);
    await refuse(bytesOf("hello"), /PNG 파일이 아니에요/);
    await refuse(new Uint8Array(), /PNG 파일이 아니에요/);
  });
  test("움직이는 PNG와 아이폰용 PNG, 모르는 필수 묶음", async () => {
    await refuse(leakyPng(8, 8, { before: [["acTL", new Uint8Array(8)]] }), /움직이는 PNG/);
    await refuse(leakyPng(8, 8, { before: [["CgBI", new Uint8Array(4)]] }), /아이폰/);
    await refuse(leakyPng(8, 8, { before: [["ABCD", new Uint8Array(4)]] }), /모르는 필수 묶음/);
  });
  test("끊긴 파일, 자료가 모자라거나 깨진 파일", async () => {
    await refuse(good.slice(0, -20), /끊겼거나 깨져/);
    const broken = good.slice();
    broken[60] ^= 0xff;
    await refuse(broken, /깨져/);
    // 자료는 멀쩡해도 확인값(CRC)이 틀리면 깨진 파일로 본다
    const wrong = good.slice();
    wrong[29] ^= 1;
    await refuse(wrong, /깨져/);
    const short = readPng(leakyPng(24, 8)).chunks.find(({ type }) => type === "IDAT")!.data;
    const file = readPng(good);
    await expect(openPng({ ...file, chunks: file.chunks.map((one) => (one.type === "IDAT" ? { ...one, data: short } : one)) })).rejects.toThrow(/깨져/);
  });
  test("너무 큰 파일과 너무 큰 그림", async () => {
    await refuse(new Uint8Array(30 * 1024 * 1024 + 1), /30MB보다 커요/);
    const huge = readPng(good);
    await expect(openPng({ ...huge, header: { ...huge.header, width: 5000, height: 5000 } })).rejects.toThrow(/64MB를 넘어요/);
  });
  test("압축은 작아도 점이 너무 많은 그림", async () => {
    const file = readPng(good);
    await expect(openPng({ ...file, header: { ...file.header, depth: 1, colour: 0, width: 20_000, height: 20_000 } })).rejects.toThrow(/점이 너무 많아/);
  });
  test("보는 프로그램마다 다르게 읽는 파일: 묶음이 겹치거나 차례가 뒤바뀐 것", async () => {
    // Pillow 와 ffmpeg 는 뒤에 나온 tRNS 를 쓴다. 앞의 것만 믿으면 숨은 색을 없다고 말하게 된다
    const palette: [string, Uint8Array] = ["PLTE", Uint8Array.of(1, 2, 3, 4, 5, 6)];
    const [solid, clear]: [string, Uint8Array][] = [["tRNS", Uint8Array.of(255, 255)], ["tRNS", Uint8Array.of(0, 0)]];
    const table = (before: [string, Uint8Array][], after: [string, Uint8Array][] = []) => makePng({ width: 4, height: 4, depth: 8, colour: 3, at: (x) => [x % 2], before, after });
    await open(table([palette, clear]));
    for (const bytes of [table([palette, solid, clear]), table([palette, palette, clear]), table([clear, palette]), table([palette], [clear])]) await refuse(bytes, /규격과 달라/);
    await refuse(new Uint8Array(Buffer.concat([good.subarray(0, 33), good.subarray(8)])), /규격과 달라/);
  });
  test("색 표에 없는 번호", async () => {
    const file = await open(makePng({ width: 4, height: 4, depth: 8, colour: 3, at: (x) => [x], before: [["PLTE", new Uint8Array(6)]] }));
    await expect(inspectPng(file)).rejects.toThrow(/색 표에 없는 번호/);
  });
});
