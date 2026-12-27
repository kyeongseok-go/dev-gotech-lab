import { VIEWS, LENS, yawToFront, type ModelCamera, type ViewName } from "@/lib/graph/home-camera";
import { clampLabel, labelLead, labelOffset, labelWeights, placeLabels, type LabelSize, type LabelSlot } from "@/lib/graph/home-labels";
import type { MapModel } from "@/lib/graph/home-model";
import { assembly, drawModel, type SceneSpots, type ScenePose } from "@/lib/graph/home-scene";
import { nearestTurn } from "@/lib/graph/camera";
import { canvasPen, readTones } from "./map-pen";
import { trackPointer } from "./map-pointer";

export interface EngineOptions {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** 이름표 버튼. model.pillars 와 같은 순서 */
  labels: readonly HTMLElement[];
  /** 짚은 점의 제목 표 */
  tag: HTMLAnchorElement;
  readout: HTMLElement;
  model: MapModel;
  /** 서버가 정한 처음 이름표 자리 — 넘겨받아야 바뀌는 순간 튀지 않는다 */
  slots: readonly LabelSlot[];
  pillar: number;
  isSpinning: boolean;
  /** 터치에서 첫 누름에 바로 연다. 아니면 첫 누름은 제목만 띄운다 */
  opensAtOnce: boolean;
  onPoint: (index: number) => void;
  onPillar: (index: number) => void;
  /** 방문자가 손댔다 — 자동 회전을 끈다 */
  onGrab: () => void;
}

export interface Engine {
  setPillar: (index: number, turnToFront: boolean) => void;
  setPoint: (index: number) => void;
  setView: (name: ViewName) => void;
  setSpin: (isOn: boolean) => void;
  destroy: () => void;
}

const SPIN_PER_SECOND = 0.055;
const SETTLE_PER_SECOND = 5;
const FRICTION_PER_SECOND = 2.6;
const LABEL_EASE_PER_SECOND = 14;
const DRAG_YAW = 0.0065;
const DRAG_PITCH = 0.005;
/** 세게 던져도 이보다 빨리 돌지 않는다(rad/초) */
const THROW_LIMIT = 2;
const EDGE = 4;
const TOP_DOWN = Math.PI / 2;

const motionQuery = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const limitThrow = (v: number) => Math.min(THROW_LIMIT, Math.max(-THROW_LIMIT, v));
const degrees = (rad: number) => String(Math.round((((rad * 180) / Math.PI) % 360) + 360) % 360).padStart(3, "0");

/** 정지 도판을 캔버스로 이어받아 돌린다. 움직일 것이 없거나 보이지 않으면 프레임을 멈춘다 */
export function startEngine(o: EngineOptions): Engine {
  const { stage, canvas, labels, tag, model } = o;
  const ctx = canvas.getContext("2d")!;
  const calm = motionQuery();
  const weight = labelWeights(model);

  let cam: ModelCamera = VIEWS.model;
  let goal: Partial<ModelCamera> | null = null;
  let lensGoal = LENS;
  let velocity = { yaw: 0, pitch: 0 };
  let spinRate = 0;
  let isSpinning = o.isSpinning;
  let pose: ScenePose = { pillar: o.pillar, point: -1 };
  let hoveredPillar = -1;
  let spots: SceneSpots = { heads: [], beads: [] };
  let slots = o.slots;
  let sizes: LabelSize[] = [];
  /** 서버가 정한 이름표의 left·top(px). 그대로 두고 transform 만 바꿔야 레이아웃 이동으로 잡히지 않는다 */
  let origins: { x: number; y: number }[] = [];
  let offsets = slots.map((_, i) => labelOffset(slots[i], { w: 0, h: 0 }));
  let tones = readTones(stage);
  let size = { width: 0, height: 0 };
  let isVisible = true;
  let frame = 0;
  let last = 0;

  // 아직 화면에 들어오지 않았을 때만 해체해 두고, 들어오면 조립한다. 이미 보이는 도판은 그대로 이어받는다
  const box = stage.getBoundingClientRect();
  const isUnseen = box.top > window.innerHeight * 0.92 || box.bottom < 0;
  let assembledAt: number | "waiting" | "done" = isUnseen && !calm.matches ? "waiting" : "done";

  const wake = () => {
    if (!frame && isVisible && !document.hidden && size.width > 0) frame = requestAnimationFrame(tick);
  };

  /** 카메라를 dt 초만큼 움직이고, 아직 움직이는 중인지 돌려준다 */
  function moveCamera(dt: number): boolean {
    const step = calm.matches ? 1 : 1 - Math.exp(-SETTLE_PER_SECOND * dt);
    const toward = (from: number, to: number) => (Math.abs(to - from) < 0.0008 ? to : from + (to - from) * step);
    const wantsSpin = isSpinning && !calm.matches && pose.point < 0 && hoveredPillar < 0 && !pointer.isHeld() && assembledAt === "done";
    // 멈출 때는 바로, 돌기 시작할 때는 서서히
    spinRate = wantsSpin ? spinRate + (SPIN_PER_SECOND - spinRate) * (1 - Math.exp(-1.4 * dt)) : 0;
    const next = {
      yaw: goal?.yaw !== undefined ? toward(cam.yaw, goal.yaw) : cam.yaw + (velocity.yaw + spinRate) * dt,
      pitch: goal?.pitch !== undefined ? toward(cam.pitch, goal.pitch) : Math.min(TOP_DOWN, Math.max(0, cam.pitch + velocity.pitch * dt)),
      lens: toward(cam.lens, lensGoal),
    };
    const isMoved = next.yaw !== cam.yaw || next.pitch !== cam.pitch || next.lens !== cam.lens;
    cam = next;
    if (goal && (goal.yaw ?? cam.yaw) === cam.yaw && (goal.pitch ?? cam.pitch) === cam.pitch) goal = null;
    const drag = Math.exp(-FRICTION_PER_SECOND * dt);
    const keep = (v: number) => (Math.abs(v * drag) < 0.004 ? 0 : v * drag);
    velocity = { yaw: keep(velocity.yaw), pitch: keep(velocity.pitch) };
    return isMoved || wantsSpin;
  }

  /** 이름표를 기둥 머리에 붙인다. 붙는 쪽이 바뀌면 짧게 미끄러진다 */
  function moveLabels(dt: number, rise?: readonly number[]): boolean {
    slots = placeLabels(spots.heads, sizes, weight, size.width, pose.pillar, slots, hoveredPillar);
    const ease = calm.matches ? 1 : 1 - Math.exp(-LABEL_EASE_PER_SECOND * dt);
    let isSliding = false;
    offsets = labels.map((el, i) => {
      const { x, y } = spots.heads[i];
      const isShown = slots[i] >= 0 && (rise?.[i] ?? 1) > 0.55;
      const to = labelOffset(slots[i], sizes[i]);
      const from = offsets[i];
      const wasHidden = el.dataset.off !== undefined;
      const isNear = Math.abs(to.x - from.x) + Math.abs(to.y - from.y) < 0.5;
      const at = wasHidden || isNear ? to : { x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease };
      if (isShown && at !== to) isSliding = true;
      if (isShown === wasHidden) el.toggleAttribute("data-off", !isShown);
      if (!isShown) return from;
      const left = clampLabel(x + at.x, sizes[i].w, size.width) - sizes[i].w / 2 - origins[i].x;
      const top = y + at.y - sizes[i].h / 2 - origins[i].y;
      const lead = labelLead(slots[i]);
      el.style.setProperty("--lead", `${lead.length}px`);
      el.style.setProperty("--lead-at", `${lead.at * 100}%`);
      el.style.transform = `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0)`;
      return at;
    });
    return isSliding;
  }

  function moveTag() {
    const at = spots.beads[pose.point];
    if (!at) return;
    const { offsetWidth: w, offsetHeight: h } = tag;
    const x = clampLabel(at.x, w + EDGE * 2, size.width) - w / 2;
    const y = at.y - h - 14 < 0 ? at.y + 14 : at.y - h - 14;
    tag.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  }

  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    let build: ReturnType<typeof assembly> | null = null;
    if (assembledAt === "waiting") build = assembly(model, 0);
    else if (assembledAt !== "done") {
      build = assembly(model, now - assembledAt);
      if (build.done) assembledAt = "done";
    }
    const isBuilding = typeof assembledAt === "number";
    const isTurning = moveCamera(dt);
    ctx.clearRect(0, 0, size.width, size.height);
    spots = drawModel(canvasPen(ctx, tones, size.width), model, cam, size.width, size.height, { ...pose, rise: build?.rise, land: build?.land });
    const isSliding = moveLabels(dt, build?.rise);
    moveTag();
    o.readout.textContent = `회전 ${degrees(cam.yaw)}°  기울기 ${degrees(cam.pitch).slice(1)}°`;
    // 첫 장면을 그린 바로 그 프레임에 정지 그림을 감춘다
    if (stage.dataset.live === undefined) stage.dataset.live = "";
    last = 0;
    if ((isTurning || isBuilding || isSliding) && isVisible && !document.hidden) {
      last = now;
      frame ||= requestAnimationFrame(tick);
    }
  }

  const pointer = trackPointer(stage, {
    spots: () => spots,
    tag,
    pinned: () => pose.point,
    opensAtOnce: o.opensAtOnce,
    onHover: ({ point, pillar }) => {
      if (point !== pose.point) o.onPoint(point);
      if (pillar !== hoveredPillar) {
        hoveredPillar = pillar;
        wake();
      }
    },
    onPillar: o.onPillar,
    onGrab: () => {
      goal = null;
      lensGoal = LENS;
      velocity = { yaw: 0, pitch: 0 };
      o.onGrab();
    },
    onDrag: (dx, dy) => {
      cam = { ...cam, yaw: cam.yaw + dx * DRAG_YAW, pitch: Math.min(TOP_DOWN, Math.max(0, cam.pitch + dy * DRAG_PITCH)) };
      wake();
    },
    onRelease: (vx, vy) => {
      if (!calm.matches) velocity = { yaw: limitThrow(vx * DRAG_YAW), pitch: limitThrow(vy * DRAG_PITCH) };
      wake();
    },
  });

  const measure = () => {
    sizes = labels.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
    origins = labels.map((el) => ({ x: (parseFloat(el.style.left) / 100) * size.width, y: (parseFloat(el.style.top) / 100) * size.height }));
    offsets = slots.map((slot, i) => labelOffset(slot, sizes[i]));
  };
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = { width, height };
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tones = readTones(stage);
    measure();
    // 캔버스 크기를 바꾸면 지워지므로 다음 프레임을 기다리지 않고 바로 다시 그린다
    if (stage.dataset.live !== undefined) {
      cancelAnimationFrame(frame);
      tick(performance.now());
    } else wake();
  });
  resize.observe(canvas);
  const sight = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    isVisible = entry.isIntersecting;
    if (entry.intersectionRatio > 0.3 && assembledAt === "waiting") assembledAt = performance.now();
    wake();
  }, { threshold: [0, 0.32] });
  sight.observe(stage);
  const repaint = () => {
    tones = readTones(stage);
    wake();
  };
  const theme = new MutationObserver(repaint);
  const forced = window.matchMedia("(forced-colors: active)");
  forced.addEventListener("change", repaint);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", wake);
  const onCalm = () => {
    if (calm.matches) assembledAt = "done";
    wake();
  };
  calm.addEventListener("change", onCalm);
  let isAlive = true;
  document.fonts?.ready.then(() => {
    if (!isAlive) return;
    measure();
    wake();
  });

  return {
    setPillar: (pillar, turnToFront) => {
      pose = { ...pose, pillar };
      if (turnToFront) {
        goal = { ...goal, yaw: nearestTurn(yawToFront(model.pillars[pillar].head), cam.yaw) };
        velocity = { yaw: 0, pitch: 0 };
      }
      wake();
    },
    setPoint: (point) => {
      pose = { ...pose, point };
      wake();
    },
    setView: (name) => {
      const view = VIEWS[name];
      goal = { yaw: nearestTurn(view.yaw, cam.yaw), pitch: view.pitch };
      lensGoal = view.lens;
      velocity = { yaw: 0, pitch: 0 };
      wake();
    },
    setSpin: (isOn) => {
      isSpinning = isOn;
      wake();
    },
    destroy: () => {
      isAlive = false;
      isVisible = false;
      cancelAnimationFrame(frame);
      pointer.stop();
      resize.disconnect();
      sight.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", wake);
      calm.removeEventListener("change", onCalm);
      forced.removeEventListener("change", repaint);
      delete stage.dataset.live;
    },
  };
}
