"use client";

import { useEffect, useRef, useState } from "react";
import { CLIP_SCENES } from "@/lib/shorts-clips";

/** 화면에 이만큼 들어오면 재생한다 */
const VISIBLE_RATIO = 0.35;

function setPlayback(root: HTMLElement | null, shouldPlay: boolean) {
  for (const video of root?.querySelectorAll("video") ?? []) {
    // 절전 모드처럼 브라우저가 재생을 막아도 포스터와 재생 단추가 남으므로 오류로 다루지 않는다
    if (shouldPlay) video.play().catch(() => undefined);
    else video.pause();
  }
}

/** 소리 없는 짧은 영상을 나란히 반복한다. 움직임 줄이기를 켠 사람에게는 저절로 재생하지 않는다 */
export function ClipPair({ scene }: { scene: keyof typeof CLIP_SCENES }) {
  const { title, clips, note } = CLIP_SCENES[scene];
  const root = useRef<HTMLElement>(null);
  /** 단추로 고른 값. 한 번이라도 누르면 자동 재생보다 우선한다 */
  const choice = useRef<boolean | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(
      ([entry]) => setPlayback(el, entry.isIntersecting && (choice.current ?? !reduced.matches)),
      { threshold: VISIBLE_RATIO },
    );
    // 읽는 도중에 설정을 켜도 바로 멈춘다
    const stopIfReduced = () => {
      if (reduced.matches) setPlayback(el, false);
    };
    observer.observe(el);
    reduced.addEventListener("change", stopIfReduced);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", stopIfReduced);
    };
  }, []);

  const toggle = () => {
    choice.current = !isPlaying;
    setPlayback(root.current, !isPlaying);
  };

  return (
    <figure ref={root} className="my-8 border border-hairline" aria-label={title}>
      <figcaption className="flex items-center justify-between gap-4 border-b border-hairline px-4 py-2 text-sm font-semibold text-on-surface">
        {title}
        <button type="button" className="stage-control" onClick={toggle}>{isPlaying ? "멈춤" : "재생"}</button>
      </figcaption>
      <div className="clip-stage">
        {clips.map(({ name, src, alt }) => (
          <div key={name}>
            <video
              src={`${src}.mp4`} poster={`${src}.webp`} width={540} height={960} aria-label={alt}
              muted loop playsInline preload="none"
              onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)}
            />
            <p>{name}</p>
          </div>
        ))}
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{note}</p>
    </figure>
  );
}
