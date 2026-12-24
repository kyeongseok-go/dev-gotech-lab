"use client";

import { useEffect, useRef, useState } from "react";
import { clipScene } from "@/lib/shorts-clips";

/** 화면에 이만큼 들어오면 재생한다 */
const VISIBLE_RATIO = 0.35;

function setPlayback(root: HTMLElement | null, shouldPlay: boolean) {
  for (const video of root?.querySelectorAll("video") ?? []) {
    if (!shouldPlay) {
      video.pause();
      continue;
    }
    // 파일을 못 불러온 영상은 재생 중으로 남으므로 멈춤으로 되돌린다. 포스터와 단추는 그대로 쓸 수 있다.
    // AbortError 는 방금 멈춘 것이라 건드리지 않는다
    video.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError")) video.pause();
    });
  }
}

/** 소리 없는 짧은 영상을 나란히 반복한다. 움직임 줄이기를 켠 사람에게는 저절로 재생하지 않는다 */
export function ClipPair({ scene }: { scene: string }) {
  const { title, clips, note } = clipScene(scene);
  const root = useRef<HTMLElement>(null);
  /** 단추로 고른 값. 한 번이라도 누르면 자동 재생보다 우선한다 */
  const choice = useRef<boolean | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(
      // 빠르게 스크롤하면 여러 건이 한꺼번에 온다. 마지막 것이 지금 상태다
      (entries) => setPlayback(el, Boolean(entries.at(-1)?.isIntersecting) && (choice.current ?? !reduced.matches)),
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

  /** 하나라도 돌고 있으면 재생 중으로 본다 */
  const syncButton = () => {
    setIsPlaying([...(root.current?.querySelectorAll("video") ?? [])].some((video) => !video.paused));
  };

  const toggle = () => {
    choice.current = !isPlaying;
    setPlayback(root.current, !isPlaying);
  };

  const action = isPlaying ? "멈춤" : "재생";

  return (
    <figure ref={root} className="my-8 border border-hairline" aria-label={title}>
      <figcaption className="flex items-center justify-between gap-4 border-b border-hairline px-4 py-2 text-sm font-semibold text-on-surface">
        {title}
        <button type="button" className="stage-control" aria-label={`${action}: ${title}`} onClick={toggle}>{action}</button>
      </figcaption>
      <div className="clip-stage">
        {clips.map(({ name, src, alt }) => (
          <div key={name}>
            <video
              src={`${src}.mp4`} poster={`${src}.webp`} width={540} height={960} aria-label={alt}
              muted loop playsInline preload="none"
              onPlay={syncButton} onPause={syncButton}
            />
            <p>{name}</p>
          </div>
        ))}
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{note}</p>
    </figure>
  );
}
