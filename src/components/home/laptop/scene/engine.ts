import {
  DirectionalLight, InstancedMesh, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { clamp, ease, LAYER_COUNT, layerStop, mix, poseAt, type Pose } from "@/lib/laptop-timeline";
import type { Rest } from "../pace";
import { D } from "./kit";
import { buildLaptop, SPREAD, type Laptop, type Sources } from "./model";

/** 층마다 카메라 높이각, 거리, 노트북이 돌아선 각도 */
const VIEWS = { high: [0.98, 0.94, 0.95, 1, 1.02], far: [9.1, 9.3, 4.4, 8.9, 8.8], yaw: [-0.2, -0.16, -0.24, -0.2, -0.16] } as const;
const PHONE_WIDTH = 820;
/** 휴대폰 첫 화면에서 노트북을 가운데보다 올리는 높이(px). 머리말과 제목 사이 한가운데다. laptop.css 의 .lap-poster 와 같다 */
const PHONE_LIFT = 153;
/** light 는 프레임이 늦는 기기에서 스크롤하는 동안만 쓴다 */
const PIXEL_RATIO = { phone: 1.75, wide: 1.6, light: 1.25 } as const;
/** 층이 위로 빠져도 카메라는 제자리에 있던 곳을 본다(빠지는 높이) */
const LEAVE = 6.2;
/** 글꼴과 그림을 이만큼만 기다린다. 더 늦으면 먼저 그려 두고 오는 대로 다시 그린다 */
const WAIT_MS = 800;

const between = (list: readonly number[], focus: number) => {
  const i = Math.min(LAYER_COUNT - 2, Math.floor(focus));
  return mix(list[i], list[i + 1], focus - i);
};

function lightUp(renderer: WebGLRenderer, scene: Scene) {
  const maker = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = maker.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.62;
  room.dispose();
  maker.dispose();
  const key = new DirectionalLight("#fff4e6", 2.6);
  key.position.set(1.2, 7.6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 });
  Object.assign(key.shadow, { radius: 6, bias: -0.0004, normalBias: 0.02 });
  const rim = new DirectionalLight("#8fd8ff", 1.5);
  rim.position.set(-5, 3, -5);
  scene.add(key, rim);
}

interface Frame { w: number; h: number; isPhone: boolean; isLight: boolean }
/** 카메라가 볼 곳과 화면에서 노트북이 놓일 자리. 글이 놓일 쪽을 비워 둔다 */
function createCamera(laptop: Laptop) {
  const camera = new PerspectiveCamera(27, 1, 0.1, 60);
  const [target, from, to] = [new Vector3(), new Vector3(), new Vector3()];
  const centers = [new Vector3(0, 0, D / 2), new Vector3(0, 0, -0.2), new Vector3(), new Vector3(0, 0, 0.1), new Vector3(0, 0, 0.2)];
  const spot = (i: number, out: Vector3) => {
    if (i === 2) return laptop.chip.getWorldPosition(out);
    laptop.layers[i].updateWorldMatrix(true, false);
    return laptop.layers[i].localToWorld(out.copy(centers[i]));
  };
  function aim(p: Pose, up: number) {
    target.set(0, mix(mix(mix(mix(0.86, 0.72, p.turn), 0.95, p.look), 0.18, p.close), 0.78, p.reopen), 0);
    target.y = mix(target.y, 0.42, p.explode) + up * 0.3 * (1 - p.view);
    const i = Math.min(LAYER_COUNT - 2, Math.floor(p.focus));
    const k = p.focus - i;
    spot(i, from);
    spot(i + 1, to);
    from.y -= LEAVE * ease(k) * p.view;
    target.lerp(from.lerp(to, k), p.view);
  }
  return {
    camera,
    place(p: Pose, up: number, { w, h, isPhone }: Frame) {
      aim(p, up);
      const aspect = w / h;
      const high = mix(mix(mix(mix(0.27, 0.2, p.turn), 0.12, p.look), 0.34, p.explode), between(VIEWS.high, p.focus), p.view);
      const fit = isPhone ? Math.max(1, 0.576 / aspect) : Math.max(1, 1.45 / aspect);
      const start = isPhone ? mix(18.8, 16, p.look) : mix(9.9, 8.7, p.look);
      const layer = between(VIEWS.far, p.focus) * (isPhone ? mix(1.44, 1.12, clamp(1 - Math.abs(p.focus - 2))) : 1);
      const far = mix(mix(start, isPhone ? 16.8 : 12.2, p.explode), layer, p.view) * fit;
      camera.position.set(target.x, target.y + Math.sin(high) * far, target.z + Math.cos(high) * far);
      camera.lookAt(target);
      const x = isPhone ? 0.5 : mix(mix(0.7, 0.335, p.explode), 0.715, p.view);
      const y = isPhone ? mix(mix(0.5 - PHONE_LIFT / h, aspect > 0.6 ? 0.38 : 0.33, p.explode), 0.26, p.view) : mix(0.52, 0.49, p.view);
      camera.aspect = aspect;
      camera.setViewOffset(w, h, (0.5 - x) * w, (0.5 - y) * h, w, h);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}

function createPicker(canvas: HTMLCanvasElement, camera: PerspectiveCamera, laptop: Laptop) {
  const ray = new Raycaster();
  const point = new Vector2();
  /** 누른 자리에 무엇이 있는지. 층 번호와 그 층의 몇 번째 단추인지 */
  return (event: { clientX: number; clientY: number }, { view, focus }: Pose): { layer: number; index: number } | null => {
    if (view < 0.9) return null;
    const box = canvas.getBoundingClientRect();
    point.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    ray.setFromCamera(point, camera);
    const layer = Math.round(focus);
    if (layer === 0) return ray.intersectObject(laptop.layers[0], true).length ? { layer, index: -1 } : null;
    if (layer === 1) {
      const found = ray.intersectObjects(laptop.keys.map((k) => k.mesh))[0];
      return found ? { layer, index: laptop.keys.findIndex((k) => k.mesh === found.object) } : null;
    }
    const index = layer === 3 ? laptop.packs.findIndex((q) => ray.intersectObject(q.group, true).length) : -1;
    return index >= 0 ? { layer, index } : null;
  };
}

export interface EngineOptions extends Sources {
  canvas: HTMLCanvasElement;
  /** 그림이나 글꼴이 늦게 와서 다시 그려야 할 때 */
  onChange: () => void;
  /** 캔버스에 쓸 글꼴 */
  fonts: Promise<unknown>;
  /** 조각 사이마다 쉰다. 그만두면 던진다 */
  rest: Rest;
}

/** 글꼴과 그림이 오면 하나씩 그려 그래픽 장치에 올린다 */
async function paintDrawings(renderer: WebGLRenderer, laptop: Laptop, { fonts, rest, onChange }: Pick<EngineOptions, "fonts" | "rest" | "onChange">) {
  let hasFonts = false;
  const loaded = fonts.catch(() => undefined).then(() => { hasFonts = true; });
  // 늦은 그림은 loadImage 의 onload 가 다시 그린다
  const images = laptop.images.map((image) => image.decode().catch(() => undefined));
  await Promise.race([Promise.all([loaded, ...images]), new Promise((done) => setTimeout(done, WAIT_MS))]);
  if (!hasFonts) void loaded.then(() => { laptop.drawings.forEach((d) => d.refresh()); onChange(); });
  for (const drawing of laptop.drawings) {
    await rest();
    drawing.redraw();
    renderer.initTexture(drawing.texture);
  }
}

/**
 * 노트북 3D. 스크롤 위치를 받아 한 장을 그리고, 층마다 이름표를 붙일 자리를 돌려준다.
 * 만드는 일을 조각내어 사이마다 쉬므로 다 될 때까지 화면이 멈추지 않는다.
 */
export async function createEngine(options: EngineOptions) {
  const { canvas, onChange, rest, data, homeSrc, markSrc } = options;
  // powerPreference 는 정하지 않는다. high-performance 는 장치가 둘인 맥에서 잠든 쪽을 깨우느라 화면을 0.9초 넘게 막는다
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const laptop = await assemble().catch((error: unknown) => { renderer.dispose(); throw error; });
  async function assemble() {
    await rest();
    lightUp(renderer, scene);
    await rest();
    const made = await buildLaptop({ data, homeSrc, markSrc }, onChange, rest);
    await paintDrawings(renderer, made, options);
    await rest();
    return made;
  }
  const shade = new ShadowMaterial({ opacity: 0.45 });
  const floor = new Mesh(new PlaneGeometry(16, 16), shade);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(laptop.root, floor);
  const view = createCamera(laptop);
  const pick = createPicker(canvas, view.camera, laptop);
  const frame: Frame = { w: 1, h: 1, isPhone: false, isLight: false };
  const [spot, count] = [new Vector3(), { frames: 0 }];

  function fit() {
    const ratio = frame.isLight ? PIXEL_RATIO.light : frame.isPhone ? PIXEL_RATIO.phone : PIXEL_RATIO.wide;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
    renderer.setSize(frame.w, frame.h, false);
  }

  const engine = {
    resize() {
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      if (w === frame.w && h === frame.h) return;
      Object.assign(frame, { w, h, isPhone: w <= PHONE_WIDTH });
      fit();
    },
    /** 화소를 줄여 가볍게 그리거나 원래대로 선명하게 그린다. 캔버스가 비므로 바로 뒤에 draw 를 부른다 */
    setLight(isLight: boolean) {
      if (isLight === frame.isLight) return;
      frame.isLight = isLight;
      fit();
    },
    /** clock 은 쉬는 동안 멈추는 시계(ms). 노트북이 살짝 흔들리고 팬이 돈다 */
    draw(t: number, clock: number) {
      const p = poseAt(t);
      const { up, dive } = laptop.pose(p, t, clock);
      const facing = mix(mix(mix(Math.PI - 0.42, -0.62, p.turn), -0.34, p.look), between(VIEWS.yaw, p.focus), p.view);
      laptop.root.rotation.y = mix(facing, -Math.PI - 0.42, p.back) + Math.sin(clock * 0.0006) * 0.03 * (1 - p.view * 0.6);
      laptop.root.updateMatrixWorld(true);
      view.place(p, up, frame);
      floor.position.y = -0.125 - 2 * SPREAD * p.explode;
      floor.visible = p.view < 0.02;
      shade.opacity = mix(0.5, 0.2, p.explode);
      renderer.render(scene, view.camera);
      canvas.dataset.frames = String(++count.frames);
      return { dive };
    },
    /** 층 이름표를 이을 점(화면 px) */
    anchors: () => laptop.anchors.map((o) => {
      o.getWorldPosition(spot).project(view.camera);
      return [((spot.x + 1) / 2) * frame.w, ((1 - spot.y) / 2) * frame.h] as const;
    }),
    pick: (event: { clientX: number; clientY: number }, t: number) => pick(event, poseAt(t)),
    setCard: laptop.setCard,
    setJob: laptop.setJob,
    setPack: laptop.setPack,
    openChip: laptop.openChip,
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        if (o instanceof InstancedMesh) o.dispose();
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
  /** 셰이더를 기다린 뒤 장면마다 한 번씩 그려 둔다. 스크롤하다 처음 보이는 부품 때문에 멈추지 않는다 */
  async function warmUp() {
    engine.resize();
    await renderer.compileAsync(scene, view.camera);
    for (const t of [0, ...Array.from({ length: LAYER_COUNT }, (_, i) => layerStop(i)), 0]) {
      await rest();
      engine.draw(t, 0);
    }
  }
  await warmUp().catch((error: unknown) => { engine.dispose(); throw error; });
  return engine;
}
export type Engine = Awaited<ReturnType<typeof createEngine>>;
