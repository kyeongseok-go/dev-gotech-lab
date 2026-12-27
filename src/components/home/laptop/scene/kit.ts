import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace, type Material, type MaterialOptions, type Object3D } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** 노트북의 폭과 깊이(3D 단위) */
export const W = 3.3;
export const D = 2.25;
export const FONT = '"Pretendard Variable", Pretendard, sans-serif';

/** 재질 색. 화면 바탕이 아니라 물건의 색이라 테마와 상관없이 같다 */
export const PAINT = {
  cream: "#e9e4d6", ink: "#17150f", hot: "#f0672f", paper: "#efeadd", black: "#161613", silver: "#c9c6bb", gold: "#d9b45a", board: "#0a302e",
} as const;

export const metal = (color: string, roughness = 0.45, metalness = 0.5, more: MaterialOptions = {}) => new MeshStandardMaterial({ color, roughness, metalness, ...more });

export function box<M extends Material>(w: number, h: number, d: number, material: M, radius = 0.03, segments = 3): Mesh<M> {
  const mesh = new Mesh(new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, h / 2 - 0.001)), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
/** 상자의 여섯 면 가운데 윗면의 차례 */
const TOP_FACE = 2;
/** 면마다 따로 그리지 않게 윗면을 맨 앞에 두고 나머지 다섯 면을 하나로 묶는다. 여섯 번 그릴 것을 두 번에 그린다 */
function topFirst(source: BufferGeometry): BufferGeometry {
  const { start, count } = source.groups[TOP_FACE];
  const geometry = new BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(source.attributes)) {
    const [from, to] = [start * itemSize, (start + count) * itemSize];
    const sorted = new Float32Array(array.length);
    sorted.set(array.subarray(from, to));
    sorted.set(array.subarray(0, from), to - from);
    sorted.set(array.subarray(to), to);
    geometry.setAttribute(name, new BufferAttribute(sorted, itemSize));
  }
  geometry.addGroup(0, count, 0);
  geometry.addGroup(count, source.attributes.position.count - count, 1);
  return geometry;
}
/** 윗면에만 그림이 있는 판 */
export function plate(w: number, h: number, d: number, top: Material, side: Material, radius: number, segments = 2): Mesh<Material[]> {
  const mesh = new Mesh<Material[]>(topFirst(new RoundedBoxGeometry(w, h, d, segments, radius)), [top, side]);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** 재질과 그림자 설정이 같은 부품을 한 덩어리로 합쳐 한 번에 그린다. 따로 움직이는 것(moving)과 그 안의 부품은 그대로 둔다 */
export function fuse(group: Object3D, moving: readonly Object3D[] = []) {
  group.updateMatrixWorld(true);
  const toGroup = group.matrixWorld.clone().invert();
  const alike = new Map<string, Mesh<Material>[]>();
  const collect = (part: Object3D) => {
    if (moving.includes(part)) return;
    if (part instanceof Mesh && !Array.isArray(part.material)) {
      const key = [part.material.uuid, part.castShadow, part.receiveShadow].join();
      alike.set(key, [...(alike.get(key) ?? []), part as Mesh<Material>]);
    }
    part.children.forEach(collect);
  };
  group.children.forEach(collect);
  for (const parts of alike.values()) {
    if (parts.length < 2) continue;
    const shapes = parts.map(({ geometry, matrixWorld }) =>
      (geometry.index ? geometry.toNonIndexed() : new BufferGeometry().copy(geometry)).applyMatrix4(toGroup.clone().multiply(matrixWorld)));
    const whole = new Mesh(mergeGeometries(shapes), parts[0].material);
    Object.assign(whole, { castShadow: parts[0].castShadow, receiveShadow: parts[0].receiveShadow });
    for (const part of parts) {
      part.removeFromParent();
      part.geometry.dispose();
    }
    group.add(whole);
  }
}

export type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;
export interface Drawn {
  texture: CanvasTexture;
  redraw(): void;
  /** 이미 그린 적이 있을 때만 다시 그린다. 아직이면 곧 그릴 차례가 온다 */
  refresh(): void;
}
/** 캔버스에 그린 그림. 만들 때는 비어 있고 engine 이 하나씩 redraw 로 그린다. 글꼴이나 그림이 늦게 오면 다시 그린다 */
export function drawn(w: number, h: number, paint: Paint): Drawn {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  let isDrawn = false;
  const redraw = () => {
    if (!c) return;
    isDrawn = true;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    paint(c, w, h);
    texture.needsUpdate = true;
  };
  return { texture, redraw, refresh() { if (isDrawn) redraw(); } };
}

/** 늘 같은 순서로 나오는 난수. 회로 무늬가 열 때마다 달라지지 않게 */
export function seeded(seed: number) {
  let now = seed;
  return () => (now = (now * 16807) % 2147483647) / 2147483647;
}

export const isReady = (image: HTMLImageElement | null): image is HTMLImageElement => image !== null && image.complete && image.naturalWidth > 0;

export function loadImage(src: string, onload: () => void): HTMLImageElement {
  const image = new Image();
  image.decoding = "async";
  image.onload = onload;
  image.src = src;
  return image;
}

/** 낱말 단위로 줄을 바꾸며 쓰고 다음 줄의 자리를 돌려준다 */
export function writeLines(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lineHeight: number, maxLines = 9): number {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    const joined = last ? `${last} ${word}` : word;
    if (last === undefined || c.measureText(joined).width > width) lines.push(word);
    else lines[lines.length - 1] = joined;
  }
  const shown = lines.slice(0, maxLines).map((line, i) => (i === maxLines - 1 && lines.length > maxLines ? `${line}…` : line));
  shown.forEach((line, i) => c.fillText(line, x, y + i * lineHeight));
  return y + shown.length * lineHeight;
}
