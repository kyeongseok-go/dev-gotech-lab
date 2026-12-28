"use client";

import { useEffect, useRef, type RefObject } from "react";
import { clamp, copyAt, COPY_SPANS, ease, LAYER_COUNT, layerAt, layerStop, over, BEATS, mix, paintAt, panelAt, seg } from "@/lib/laptop-timeline";
import type { LaptopData } from "@/lib/home-laptop";
import { createPace } from "./pace";
import type { Engine } from "./scene/engine";

/** laptop.css 의 조건과 같아야 한다. 맞지 않으면 정지 그림으로 차례로 읽는다. 눕힌 휴대폰처럼 낮은 창도 정지 그림이다 */
const MOVING = "(prefers-reduced-motion: no-preference) and (scripting: enabled) and ((orientation: portrait) or (min-height: 600px))";
/** 손을 댄 뒤 이만큼은 계속 그리고, 그 뒤에는 쉰다 */
const AWAKE_MS = 6000;
const FOLLOW = 0.1;
const CALM = 0.05;
/** 정지 그림을 3D 로 바꾸는 손길. 3D 는 첫 화면이 다 뜬 뒤 한가할 때 미리 만들어 두고, 아직이면 이때 서두른다 */
const TOUCHES = ["scroll", "pointermove", "pointerdown", "touchstart", "keydown"] as const;
/** 이보다 늦은 프레임이 거듭되면 느린 기기로 보고, 움직이는 동안만 화소를 줄인다 */
const LATE_MS = 25;
const LATE_LIMIT = 3;
/** 제때 그린 프레임 하나가 늦은 프레임을 이만큼 지운다. 어쩌다 한 번 늦은 것은 느린 기기로 치지 않는다 */
const LATE_FORGET = 0.1;
/** 스크롤이 멈추고 이만큼 지나면 다시 선명하게 그린다 */
const SHARPEN_MS = 160;
const LABEL_GAP = 118;
const LINE_SPACE = 14;

export interface StoryChoice { card: number; job: number; pack: number; isOpen: boolean }
export interface StoryActions { setCard(i: number): void; setJob(i: number): void; setPack(i: number): void }
interface StoryOptions extends StoryActions { data: LaptopData; homeSrc: string; markSrc: string; choice: StoryChoice }

const show = (el: HTMLElement | SVGElement, opacity: number, transform = "") => {
  el.style.opacity = String(opacity);
  el.style.visibility = opacity > 0.02 ? "visible" : "hidden";
  el.style.transform = transform;
};

/** 스크롤 위치에 맞춰 바탕색, 글, 층 설명을 움직인다. 3D 가 없어도 돈다 */
function createPainter(root: HTMLElement, stage: HTMLElement) {
  const all = <T extends Element>(selector: string) => [...root.querySelectorAll<T & HTMLElement>(selector)];
  const copies = all("[data-copy]").map((el) => ({ el, name: el.dataset.copy as keyof typeof COPY_SPANS }));
  const [panels, rail, parts] = [all(".lap-panel"), all(".lap-rail [data-layer]"), all(".lap-parts li")];
  const [hint, wires] = [root.querySelector<HTMLElement>(".lap-hint"), [...root.querySelectorAll<SVGGElement>(".lap-wires g")]];
  const moved = [...copies.map((c) => c.el), ...panels, ...parts, ...wires, ...(hint ? [hint] : [])];

  function paint(t: number) {
    const { paint: [from, to, amount], ink, paper } = paintAt(t);
    stage.style.setProperty("--lap-bg", `color-mix(in srgb, var(${to}) ${(amount * 100).toFixed(1)}%, var(${from}))`);
    stage.style.setProperty("--lap-fg", `var(${ink})`);
    stage.style.setProperty("--lap-on", `var(${paper})`);
    for (const { el, name } of copies) {
      const { opacity, shift } = copyAt(t, name);
      show(el, opacity, `translateY(${(shift * 36).toFixed(1)}px)`);
    }
    panels.forEach((el, i) => {
      const { opacity, shift } = panelAt(t, i);
      show(el, opacity, `translateY(${(shift * 44).toFixed(1)}px)`);
    });
    if (hint) show(hint, 1 - seg(t, 0.006, 0.025));
    const now = layerAt(t);
    rail.forEach((el, i) => (i === now ? el.setAttribute("aria-current", "true") : el.removeAttribute("aria-current")));
  }
  /** 벌어진 층과 이름표를 줄로 잇는다. 좁은 화면에서는 줄 없이 아래에 목록으로 둔다 */
  function label(t: number, points: readonly (readonly [number, number])[] | null, dive: number) {
    stage.style.setProperty("--lap-veil", ease(seg(dive, 0.4, 1)).toFixed(3));
    const hide = 1 - seg(t, BEATS.parts.to - 0.018, BEATS.parts.to);
    const isWide = getComputedStyle(parts[0]).position === "absolute";
    const ys = isWide && points ? spread(points.map((p) => p[1]), stage.clientHeight) : [];
    parts.forEach((el, i) => {
      const on = ease(seg(over(t, BEATS.parts), i * 0.05, i * 0.05 + 0.16)) * hide;
      show(el, on, isWide ? `translateX(${((1 - on) * 30).toFixed(1)}px)` : "");
      const wire = wires[i];
      show(wire, isWide && points ? on : 0);
      if (!isWide || !points || on < 0.02) return;
      el.style.top = `${ys[i]}px`;
      const [ax, ay] = points[i];
      const x = el.offsetLeft - LINE_SPACE;
      const turn = ax + (x - ax) * 0.45;
      const at = (px: number, py: number) => `${mix(ax, px, on).toFixed(1)},${mix(ay, py, on).toFixed(1)}`;
      wire.querySelector("circle")?.setAttribute("transform", `translate(${ax.toFixed(1)} ${ay.toFixed(1)})`);
      wire.querySelector("polyline")?.setAttribute("points", [`${ax.toFixed(1)},${ay.toFixed(1)}`, at(turn, ay), at(turn + 22, ys[i]), at(x, ys[i])].join(" "));
    });
  }
  /** 정지 그림으로 읽을 때는 인라인 값을 모두 걷어 CSS 의 차례 배치로 돌아간다 */
  function clear() {
    for (const el of moved) el.removeAttribute("style");
    stage.removeAttribute("style");
    rail.forEach((el) => el.removeAttribute("aria-current"));
  }
  return { paint, label, clear };
}

/** 이름표끼리 겹치지 않게 위아래로 벌린다 */
function spread(points: number[], height: number): number[] {
  const gap = Math.min(LABEL_GAP, height * 0.142);
  const ys = [...points];
  const last = ys.length - 1;
  for (let i = 1; i <= last; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
  ys[last] = Math.min(ys[last], height - 130);
  for (let i = last - 1; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - gap);
  const short = Math.max(0, 130 - ys[0]);
  return ys.map((y, i) => y + short * (1 - i / ys.length));
}

/** 그래픽 장치 없이 CPU 로 흉내 내는 그리기. 3D 는 되지만 스크롤이 끊긴다. 크롬은 이것을 느리다고 알려 주지 않는다 */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render/i;
function canDraw(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const device = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !SOFTWARE.test(device);
}

/** 데이터를 아끼는 방문자에게는 손대기 전에 3D 를 받지 않는다 */
const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** 글꼴이 캔버스에 쓰이려면 먼저 받아 두어야 한다. 받을 글자를 알려 주면 그 조각만 온다 */
const loadFonts = (data: LaptopData) => {
  const text = `고텍이 GoTechy 고경석 다룬 것 지금 만든 곳 문서 엔진 응용 풀스택 서울 뚜껑을 열어 보세요 ${data.maker.engine} ${data.jobs.map((j) => j.key).join("")} ${data.records.map((r) => r.big + r.small.join("")).join("")} ${data.cards.map((c) => c.day + c.title + c.point).join("")}`;
  return Promise.all(["500", "700", "850"].map((weight) => document.fonts.load(`${weight} 60px "Pretendard Variable"`, text)));
};

interface Host { root: HTMLElement; stage: HTMLElement; canvas: HTMLCanvasElement; options: () => StoryOptions }

function runStory({ root, stage, canvas, options }: Host, engineRef: RefObject<Engine | null>, wakeRef: RefObject<() => void>) {
  const painter = createPainter(root, stage);
  const stop = new AbortController();
  const { signal } = stop;
  const pace = createPace(signal);
  let [raf, last, shown, model, clock, calm, awakeUntil, late, movedAt] = [0, 0, -1, 0, 0, 0, 0, 0, 0];
  let [isVisible, isLoading, isTouched, hasCaughtUp] = [false, false, false, false];
  /** 만들어 두고 아직 보여 주지 않은 3D */
  let ready: Engine | null = null;

  const goal = () => clamp(-root.getBoundingClientRect().top / Math.max(1, root.offsetHeight - window.innerHeight));
  function drawModel(step: (rate: number) => number, isAwake: boolean, dt: number): boolean {
    const engine = engineRef.current;
    if (!engine) {
      painter.label(shown, null, 0);
      return false;
    }
    calm += ((isAwake ? 1 : 0) - calm) * step(CALM);
    clock += dt * calm;
    // 그림에서 3D 로 바뀐 직후에는 처음 자세에서 지금 자리까지 부드럽게 따라온다
    if (!hasCaughtUp) model += (shown - model) * step(FOLLOW);
    if (Math.abs(shown - model) < 0.0005) hasCaughtUp = true;
    if (hasCaughtUp) model = shown;
    if (late < LATE_LIMIT) late = Math.max(0, late + (dt > LATE_MS ? 1 : -LATE_FORGET));
    engine.setLight(late >= LATE_LIMIT && last - movedAt < SHARPEN_MS);
    const { dive } = engine.draw(model, clock);
    painter.label(model, engine.anchors(), dive);
    return calm > 0.01 || !hasCaughtUp;
  }
  function tick(now: number) {
    raf = 0;
    const dt = Math.min(50, now - last || 16);
    last = now;
    const step = (rate: number) => 1 - Math.pow(1 - rate, dt / 16.7);
    const to = goal();
    if (shown !== to) movedAt = now;
    shown = shown < 0 || Math.abs(to - shown) < 0.00004 ? to : shown + (to - shown) * step(FOLLOW);
    painter.paint(shown);
    const isBusy = drawModel(step, now < awakeUntil, dt);
    // 그리는 사이에 화면 그림이 바뀌면 wake 가 이미 다음 장을 예약했다. 또 예약하면 한 프레임에 두 번씩 그리게 된다
    if (!raf && isVisible && (shown !== to || isBusy)) raf = requestAnimationFrame(tick);
  }
  function wake() {
    awakeUntil = performance.now() + AWAKE_MS;
    if (raf || !isVisible) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  wakeRef.current = wake;

  /** 3D 를 못 쓰면 정지 그림으로 바꾸되, 읽던 층을 놓치지 않게 그 자리로 옮긴다 */
  function giveUp() {
    if (signal.aborted) return;
    const [layer, isPast, before] = [layerAt(shown), root.getBoundingClientRect().bottom < 0, root.offsetHeight];
    root.dataset.still = "";
    dispose();
    if (isPast) window.scrollBy({ top: root.offsetHeight - before, behavior: "instant" });
    else if (layer >= 0) document.getElementById(`lap-${layer}`)?.scrollIntoView({ behavior: "instant" });
  }
  /** 만들어 둔 3D 를 정지 그림과 바꾼다. 만드는 사이에 고른 것과 창 크기를 맞춘다 */
  function goLive() {
    if (!ready) return;
    const engine = ready;
    ready = null;
    applyChoice(engine);
    engine.resize();
    engine.draw(model, clock);
    engineRef.current = engine;
    root.dataset.live = "";
    wake();
  }
  function applyChoice(engine: Engine) {
    const { choice } = options();
    engine.setJob(choice.job);
    engine.setPack(choice.pack);
    engine.setCard(choice.card);
    if (choice.isOpen) engine.openChip();
  }
  async function load() {
    if (isLoading) return;
    isLoading = true;
    try {
      const { createEngine } = await import("./scene/engine");
      if (signal.aborted) return;
      const { data, homeSrc, markSrc } = options();
      const engine = await createEngine({ canvas, data, homeSrc, markSrc, onChange: wake, fonts: loadFonts(data), rest: pace.rest });
      if (signal.aborted) return engine.dispose();
      ready = engine;
      root.dataset.ready = "";
      if (isTouched) goLive();
    } catch (error) {
      if (signal.aborted) return;
      console.warn("첫 장면의 3D 를 그리지 못해 정지 그림으로 보여 줍니다", error);
      giveUp();
    }
  }
  const pickAt = (event: MouseEvent) => engineRef.current?.pick(event, shown) ?? null;
  function press(event: MouseEvent) {
    const found = pickAt(event);
    if (!found) return;
    const { setCard, setJob, setPack, choice, data } = options();
    if (found.layer === 0) setCard((choice.card + 1) % data.cards.length);
    if (found.layer === 1) setJob(found.index);
    if (found.layer === 3) setPack(found.index);
  }
  function dispose() {
    stop.abort();
    watcher.disconnect();
    cancelAnimationFrame(raf);
    (engineRef.current ?? ready)?.dispose();
    engineRef.current = ready = null;
    delete root.dataset.live;
    delete root.dataset.ready;
    painter.clear();
    wakeRef.current = () => undefined;
  }

  const watcher = new IntersectionObserver((entries) => { isVisible = entries.at(-1)?.isIntersecting ?? isVisible; wake(); });
  watcher.observe(root);
  window.addEventListener("scroll", wake, { passive: true, signal });
  window.addEventListener("resize", () => { engineRef.current?.resize(); wake(); }, { signal });
  canvas.addEventListener("click", press, { signal });
  canvas.addEventListener("pointermove", (e) => { canvas.style.cursor = pickAt(e) ? "pointer" : ""; }, { passive: true, signal });
  canvas.addEventListener("webglcontextlost", giveUp, { signal });
  const begin = () => {
    if (!isVisible && goal() >= 1) return;
    isTouched = true;
    pace.hurry();
    if (ready) goLive();
    else void load();
  };
  /** 첫 화면이 다 뜨고 한가해지면 미리 만든다 */
  const prepare = () => { if (!savesData()) pace.rest().then(load, () => undefined); };
  for (const type of TOUCHES) window.addEventListener(type, begin, { passive: true, signal });
  const checking = window.setTimeout(() => {
    if (!canDraw()) return giveUp();
    if (goal() > 0 && goal() < 1) return begin();
    if (document.readyState === "complete") prepare();
    else window.addEventListener("load", prepare, { once: true, signal });
  }, 0);
  signal.addEventListener("abort", () => window.clearTimeout(checking));
  return dispose;
}

/** 첫 장면을 켠다. 움직임 줄이기를 켜고 끄면 바로 따라간다 */
export function useStory(rootRef: RefObject<HTMLElement | null>, options: StoryOptions) {
  const engineRef = useRef<Engine | null>(null);
  const wakeRef = useRef<() => void>(() => undefined);
  const latest = useRef(options);
  useEffect(() => { latest.current = options; });

  useEffect(() => {
    const root = rootRef.current;
    const stage = root?.querySelector<HTMLElement>(".lap-stage");
    const canvas = root?.querySelector<HTMLCanvasElement>(".lap-canvas");
    if (!root || !stage || !canvas) return;
    const media = window.matchMedia(MOVING);
    let off: (() => void) | null = null;
    const sync = () => {
      off?.();
      off = media.matches && !("still" in root.dataset) ? runStory({ root, stage, canvas, options: () => latest.current }, engineRef, wakeRef) : null;
    };
    sync();
    media.addEventListener("change", sync);
    return () => { media.removeEventListener("change", sync); off?.(); };
  }, [rootRef]);

  const { card, job, pack, isOpen } = options.choice;
  useEffect(() => { engineRef.current?.setCard(card); wakeRef.current(); }, [card]);
  useEffect(() => { engineRef.current?.setJob(job); wakeRef.current(); }, [job]);
  useEffect(() => { engineRef.current?.setPack(pack); wakeRef.current(); }, [pack]);
  useEffect(() => { if (isOpen) engineRef.current?.openChip(); wakeRef.current(); }, [isOpen]);
}

/** 층 바로가기. 움직이는 장면에서는 그 층의 스크롤 위치로, 정지 그림에서는 보통 링크처럼 간다 */
export function goToLayer(root: HTMLElement | null, i: number, isKeyboard: boolean): boolean {
  if (!root || "still" in root.dataset || !window.matchMedia(MOVING).matches || i < 0 || i >= LAYER_COUNT) return false;
  const top = window.scrollY + root.getBoundingClientRect().top + (root.offsetHeight - window.innerHeight) * layerStop(i);
  // 키보드로 고르면 기다리지 않게 바로 옮기고, 보이게 된 설명에 초점을 준다
  window.scrollTo({ top, behavior: isKeyboard ? "instant" : "smooth" });
  if (isKeyboard) focusWhenShown(root.querySelector<HTMLElement>(`#lap-${i} h2`));
  return true;
}
function focusWhenShown(heading: HTMLElement | null, tries = 120) {
  if (!heading || tries === 0) return;
  if (getComputedStyle(heading).visibility === "visible") return heading.focus({ preventScroll: true });
  requestAnimationFrame(() => focusWhenShown(heading, tries - 1));
}
