"use client";

import { type DragEvent, type RefObject, useEffect, useRef, useState } from "react";
import { MAX_FILE_MB, PngError, readPng } from "@/lib/png/file";
import { cleanPng, drawPng, type Findings, inspectPng, type Picture, verdictOf } from "@/lib/png/hidden";
import { type OpenedPng, openPng } from "@/lib/png/pixels";
import { cleanedText, cleanName, describeHeader, extrasText, reportOf, savedText } from "@/lib/png/words";
import { SAMPLE } from "@/lib/png-sample";

/** 화면에 그릴 그림의 긴 변(점) */
const PREVIEW_SIDE = 900;
const UNKNOWN_ERROR = "이 브라우저에서 파일을 풀다가 멈췄어요. 숨은 색이 있는지 알 수 없어요.";

interface Looked {
  /** 몇 번째로 고른 파일인지. 새 파일이면 고른 것을 처음으로 돌린다 */
  id: number;
  name: string;
  size: number;
  file: OpenedPng;
  found: Findings;
  seen: Picture;
  bared: Picture;
}

interface Done {
  url: string;
  size: number;
  bared: Picture;
  faintToo: boolean;
}

/** 까닭을 아는 오류만 그대로 보여 주고, 모르는 오류는 기록에 남긴다 */
function reasonOf(error: unknown): string {
  if (error instanceof PngError) return error.message;
  console.error("PNG 살피기 실패", error);
  return UNKNOWN_ERROR;
}

function Preview({ picture, name, label }: { picture: Picture; name: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    ref.current?.getContext("2d")?.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
  }, [picture]);
  return (
    <div>
      <p>{name}</p>
      <div className="png-board"><canvas ref={ref} role="img" aria-label={label} width={picture.width} height={picture.height} /></div>
    </div>
  );
}

function Picker({ onPick, onSample, inputRef }: { onPick: (file: File) => void; onSample: () => void; inputRef: RefObject<HTMLInputElement | null> }) {
  const [isOver, setIsOver] = useState(false);
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(false);
    const file = event.dataTransfer.files[0];
    if (file) onPick(file);
  };
  return (
    <div className="png-drop" data-over={isOver || undefined} onDragOver={(event) => { event.preventDefault(); setIsOver(true); }} onDragLeave={() => setIsOver(false)} onDrop={drop}>
      <p>PNG 한 장을 여기에 끌어다 놓거나, 단추로 고르세요.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <label className="stage-control png-pick">
          <input ref={inputRef} type="file" accept="image/png,.png" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) onPick(file); event.target.value = ""; }} />
          내 PNG 고르기
        </label>
        <button type="button" className="stage-control" onClick={onSample}>위의 시험 그림으로 해 보기</button>
      </div>
      <p className="text-sm">파일은 서버로 보내지 않고 이 브라우저 안에서만 풀어요. {MAX_FILE_MB}MB, 1,600만 점쯤까지 읽어요.</p>
    </div>
  );
}

function Cleaner({ looked, done, isBusy, onClean }: { looked: Looked; done: Done | null; isBusy: boolean; onClean: (faintToo: boolean) => void }) {
  const { found, file, name, size } = looked;
  const [faintToo, setFaintToo] = useState(false);
  const isSingleColour = file.header.colour === 0 || file.header.colour === 2;
  const hasLeft = ["left", "flat"].includes(verdictOf(found));
  const canClean = !isSingleColour && (hasLeft || found.faint > 0);
  const extras = extrasText(found, canClean);
  if (!canClean) return extras && <p className="border-t border-hairline p-4 text-[15px] leading-relaxed text-on-surface-variant">{extras}</p>;
  const canStart = hasLeft || faintToo;
  return (
    <div className="grid gap-3 border-t border-hairline p-4">
      {found.faint > 0 && (
        <label className="score-check">
          <input type="checkbox" autoComplete="off" checked={faintToo} onChange={(event) => setFaintToo(event.target.checked)} />
          거의 안 보이는 점(불투명도 5% 미만) {found.faint.toLocaleString("ko-KR")}개도 지우기
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="stage-control png-go" aria-disabled={isBusy || !canStart || undefined} onClick={() => { if (!isBusy && canStart) onClean(faintToo); }}>숨은 색 지우기</button>
        {done && <a className="stage-control" href={done.url} download={cleanName(name)}>지운 파일 내려받기</a>}
      </div>
      {done && <p className="text-[15px] leading-relaxed text-on-surface-variant">{savedText(size, done.size)} 만든 파일을 다시 풀어 보니, {done.faintToo ? "거의 안 보이던 점을 뺀 나머지 점이" : "보이는 점이"} 원본과 모두 같았어요.</p>}
      {extras && <p className="text-[15px] leading-relaxed text-on-surface-variant">{extras}</p>}
    </div>
  );
}

/** 고른 PNG 를 브라우저 안에서 풀어 숨은 색을 보여 주고, 지운 파일을 만든다 */
export function PngChecker() {
  const [looked, setLooked] = useState<Looked | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [words, setWords] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  /** 늦게 끝난 앞 파일이 새 결과를 덮지 않게 차례를 센다 */
  const turn = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (done) URL.revokeObjectURL(done.url); }, [done]);
  useEffect(() => () => { turn.current = -1; }, []);

  const run = async (note: string, work: (isCurrent: () => boolean) => Promise<void>) => {
    const mine = ++turn.current;
    const isCurrent = () => turn.current === mine;
    setIsBusy(true);
    setWords(note);
    try {
      await work(isCurrent);
    } catch (error) {
      if (isCurrent()) setWords(reasonOf(error));
    } finally {
      if (isCurrent()) setIsBusy(false);
    }
  };

  const look = (name: string, load: () => Promise<Blob>) => run(`${name} 파일을 풀고 있어요.`, async (isCurrent) => {
    setLooked(null);
    setDone(null);
    const blob = await load();
    if (blob.size > MAX_FILE_MB * 1024 * 1024) throw new PngError(`파일이 ${MAX_FILE_MB}MB보다 커요. 브라우저가 멈출 수 있어 읽지 않았어요.`);
    const file = await openPng(readPng(new Uint8Array(await blob.arrayBuffer())));
    const found = await inspectPng(file);
    if (!isCurrent()) return;
    const { title, body } = reportOf(found);
    setLooked({ id: turn.current, name, size: blob.size, file, found, seen: drawPng(file, PREVIEW_SIDE, false), bared: drawPng(file, PREVIEW_SIDE, true) });
    setWords(`${title}. ${body}`);
  });

  const loadSample = async () => {
    const response = await fetch(SAMPLE.file);
    if (!response.ok) throw new PngError("시험 그림을 받지 못했어요. 잠시 뒤에 다시 눌러 주세요.");
    return response.blob();
  };

  const clean = (faintToo: boolean) => run("숨은 색을 지우고 있어요.", async (isCurrent) => {
    if (!looked) return;
    setDone(null);
    const { bytes, file } = await cleanPng(looked.file, faintToo);
    if (!isCurrent()) return;
    setDone({ url: URL.createObjectURL(new Blob([bytes], { type: "image/png" })), size: bytes.length, bared: drawPng(file, PREVIEW_SIDE, true), faintToo });
    setWords(cleanedText(faintToo ? 0 : looked.found.faint));
  });

  return (
    <figure className="my-8 border border-hairline" aria-label="내 PNG에 숨은 배경 확인하기">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">내 PNG에 배경이 남아 있는지 보고, 지운 파일을 받아 가세요.</figcaption>
      <noscript><p className="p-4 text-[15px] leading-relaxed text-on-surface-variant">이 도구는 브라우저에서 자바스크립트로 PNG를 풀어요. 자바스크립트가 꺼져 있다면 아래에 적은 파이썬 코드로 확인할 수 있어요.</p></noscript>
      <div className="needs-script">
        <Picker inputRef={inputRef} onPick={(file) => look(file.name, async () => file)} onSample={() => look(SAMPLE.name, loadSample)} />
        <p role="status" className="png-words" data-empty={!words || undefined}>{words}</p>
        {looked && (
          <>
            <p className="px-4 pb-3 text-sm text-on-surface-muted [overflow-wrap:anywhere]">{looked.name}, {describeHeader(looked.file.header)}</p>
            <div className="alpha-pair png-results" data-three={Boolean(done) || undefined}>
              <Preview picture={looked.seen} name="눈에 보이는 그림" label="고른 파일이 보통 화면에 보이는 모습" />
              <Preview picture={looked.bared} name="알파를 모두 올린 그림" label="고른 파일의 투명한 점까지 모두 보이게 한 모습" />
              {done && <Preview picture={done.bared} name="지운 뒤 알파를 올린 그림" label="숨은 색을 지운 파일의 투명한 점까지 모두 보이게 한 모습" />}
            </div>
            <Cleaner key={looked.id} looked={looked} done={done} isBusy={isBusy} onClean={clean} />
          </>
        )}
      </div>
    </figure>
  );
}
