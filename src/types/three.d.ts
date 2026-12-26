/**
 * three 에서 홈 첫 장면이 쓰는 부분만 적은 형 선언.
 * 의존성을 하나로 두려고 @types/three 대신 직접 적었다. 새 기능을 쓰면 여기에 더한다.
 */
declare module "three" {
  export class Vector2 { constructor(x?: number, y?: number); set(x: number, y: number): this }
  export class Vector3 {
    constructor(x?: number, y?: number, z?: number);
    x: number; y: number; z: number;
    set(x: number, y: number, z: number): this;
    copy(v: Vector3): this;
    lerp(v: Vector3, amount: number): this;
    project(camera: Camera): this;
  }
  export class Euler { x: number; y: number; z: number }
  export class Color {
    constructor(color?: string);
    set(color: string): this;
    copy(c: Color): this;
    lerp(c: Color, amount: number): this;
    multiplyScalar(s: number): this;
  }
  export class Object3D {
    position: Vector3; rotation: Euler; scale: Vector3; visible: boolean; castShadow: boolean; receiveShadow: boolean;
    add(...objects: Object3D[]): this;
    getWorldPosition(target: Vector3): Vector3;
    localToWorld(v: Vector3): Vector3;
    updateMatrixWorld(force?: boolean): void;
    updateWorldMatrix(parents: boolean, children: boolean): void;
    traverse(visit: (o: Object3D) => void): void;
  }
  export class Group extends Object3D {}
  export class Scene extends Object3D { environment: Texture | null; environmentIntensity: number }
  export class Camera extends Object3D {}
  export class PerspectiveCamera extends Camera {
    constructor(fov: number, aspect: number, near: number, far: number);
    aspect: number;
    lookAt(v: Vector3): void;
    setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number): void;
    updateProjectionMatrix(): void;
  }
  export class BufferGeometry { dispose(): void }
  export class BoxGeometry extends BufferGeometry { constructor(w: number, h: number, d: number) }
  export class PlaneGeometry extends BufferGeometry { constructor(w: number, h: number) }
  export class CylinderGeometry extends BufferGeometry { constructor(top: number, bottom: number, h: number, segments: number) }
  export class TorusGeometry extends BufferGeometry { constructor(radius: number, tube: number, radial: number, tubular: number) }
  export class Texture { colorSpace: string; anisotropy: number; needsUpdate: boolean; dispose(): void }
  export class CanvasTexture extends Texture { constructor(canvas: HTMLCanvasElement) }
  export class Material { opacity: number; dispose(): void }
  export interface MaterialOptions {
    color?: string; roughness?: number; metalness?: number; map?: Texture; transparent?: boolean; opacity?: number;
    emissive?: string; emissiveMap?: Texture; emissiveIntensity?: number; toneMapped?: boolean; clearcoat?: number; clearcoatRoughness?: number;
  }
  export class MeshBasicMaterial extends Material { constructor(o?: MaterialOptions) }
  export class MeshStandardMaterial extends Material {
    constructor(o?: MaterialOptions);
    color: Color; emissive: Color; map: Texture | null;
    clone(): this;
  }
  export class MeshPhysicalMaterial extends MeshStandardMaterial {}
  export class ShadowMaterial extends Material { constructor(o?: { opacity?: number }) }
  export class Mesh<M extends Material | Material[] = Material | Material[]> extends Object3D {
    constructor(geometry: BufferGeometry, material: M);
    geometry: BufferGeometry; material: M;
  }
  export class DirectionalLight extends Object3D {
    constructor(color: string, intensity: number);
    shadow: { mapSize: Vector2; radius: number; bias: number; normalBias: number; camera: { left: number; right: number; top: number; bottom: number; near: number; far: number } };
  }
  export class Raycaster {
    setFromCamera(point: Vector2, camera: Camera): void;
    intersectObject(o: Object3D, recursive?: boolean): { object: Object3D }[];
    intersectObjects(o: Object3D[], recursive?: boolean): { object: Object3D }[];
  }
  export class WebGLRenderer {
    constructor(o: { canvas: HTMLCanvasElement; antialias?: boolean; alpha?: boolean; powerPreference?: string; failIfMajorPerformanceCaveat?: boolean });
    toneMapping: number; toneMappingExposure: number;
    shadowMap: { enabled: boolean; type: number };
    setPixelRatio(ratio: number): void;
    setSize(w: number, h: number, updateStyle?: boolean): void;
    render(scene: Scene, camera: Camera): void;
    dispose(): void;
  }
  export class PMREMGenerator {
    constructor(renderer: WebGLRenderer);
    fromScene(scene: Scene, sigma?: number): { texture: Texture; dispose(): void };
    dispose(): void;
  }
  export const SRGBColorSpace: string;
  export const NeutralToneMapping: number;
  export const PCFShadowMap: number;
}
declare module "three/addons/geometries/RoundedBoxGeometry.js" {
  import { BufferGeometry } from "three";
  export class RoundedBoxGeometry extends BufferGeometry { constructor(w: number, h: number, d: number, segments?: number, radius?: number) }
}
declare module "three/addons/environments/RoomEnvironment.js" {
  import { Scene } from "three";
  export class RoomEnvironment extends Scene { dispose(): void }
}
