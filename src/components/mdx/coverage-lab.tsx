"use client";

import { useId, useMemo, useState } from "react";
import { addTests, AVERAGES, CELL_COUNT, FIRST_TESTS, type Pair, pairOf, runTest, sampleTests, type TestResult, wrongCells } from "@/lib/rattle";
import { CoverageMap } from "./coverage-map";

const SAMPLE = 20;
/** 이보다 작은 두 수는 더해도 u8 을 넘지 않는다 */
const SMALL = 128;
const count = (n: number) => n.toLocaleString("ko-KR");
const callOf = ({ input: [a, b], got, want }: TestResult) => `avg(${a}, ${b}) = ${got} (맞는 답 ${want})`;

function Slider({ name, value, onChange }: { name: string; value: number; onChange: (value: number) => void }) {
  const id = useId();
  return (
    <div className="grid grid-cols-[1.25rem_1fr_2.25rem] items-center gap-2">
      <label htmlFor={id} className="font-code text-on-surface">{name}</label>
      <input id={id} type="range" autoComplete="off" min={0} max={255} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full min-w-0 cursor-pointer accent-[var(--do-primary)]" />
      <span aria-hidden className="text-right font-code tabular text-on-surface">{value}</span>
    </div>
  );
}

/** 자바스크립트가 꺼져 있을 때 보이는 멈춘 그림: 테스트 세 개와 틀린 삼각형 */
function StillMap() {
  return (
    <div className="grid gap-4 p-4 sm:grid-cols-2">
      <svg viewBox="0 0 256 256" role="img" aria-label="테스트 세 개는 왼쪽 아래에 모여 있고, 오른쪽 위 삼각형이 모두 틀린 칸이에요" className="w-full border border-hairline">
        <path d="M0 0H256V256Z" className="mark-fill" />
        {FIRST_TESTS.map(([a, b]) => <circle key={a} cx={a + 0.5} cy={255.5 - b} r="4.5" className="ink-line frame-paper" />)}
      </svg>
      <p className="text-[15px] leading-relaxed text-on-surface-variant">
        가로가 a, 세로가 b예요. 동그라미 세 개가 통과한 테스트이고, 색칠한 32,640칸은 (a + b) / 2가 틀리는 입력이에요. 자바스크립트를 켜면 직접 찍어 볼 수 있어요.
      </p>
    </div>
  );
}

interface StatusProps {
  results: readonly TestResult[];
  /** 방금 직접 찍은 테스트 */
  last: TestResult | null;
  /** 모든 칸을 볼 때만 있다. first 는 처음 만나는 반례 */
  wrong: { total: number; first: TestResult | null } | null;
}

function Status({ results, wrong, last }: StatusProps) {
  const failed = results.filter(({ isPass }) => !isPass);
  const tests = failed.length > 0 ? `테스트 ${results.length}개 중 ${failed.length}개 실패` : `테스트 ${results.length}개 모두 통과`;
  if (!wrong) {
    const shown = last ?? failed[0];
    return (
      <>
        <strong className={`block text-lg ${failed.length > 0 ? "text-do-primary" : "text-on-surface"}`}>{tests}</strong>
        {shown && `${callOf(shown)}. `}
        아직 안 본 {count(CELL_COUNT - results.length)}칸은 맞는지 틀리는지 몰라요.
      </>
    );
  }
  return (
    <>
      <strong className={`block text-lg ${wrong.first ? "text-do-primary" : "text-on-surface"}`}>
        {wrong.first ? `${count(wrong.total)}칸이 틀려요` : "틀린 칸이 없어요"}
      </strong>
      {wrong.first
        ? `${last ? `방금 찍은 ${callOf(last)}. ` : ""}처음 만나는 반례: ${callOf(wrong.first)}. 고른 입력만 봤을 때는 ${tests}.`
        : `${count(CELL_COUNT)}칸을 모두 계산했어요.`}
    </>
  );
}

/** 테스트를 하나씩 찍어 보고, 모든 칸을 계산했을 때와 견줘 보는 도판 */
export function CoverageLab() {
  const group = useId();
  const [picked, setPicked] = useState(0);
  const [isAll, setIsAll] = useState(false);
  const [tests, setTests] = useState(FIRST_TESTS);
  const [last, setLast] = useState<Pair | null>(null);
  const [seed, setSeed] = useState(1);
  const [[a, b], setInput] = useState<Pair>([30, 60]);
  const { code, run } = AVERAGES[picked];

  const results = useMemo(() => tests.map((input) => runTest(run, input)), [run, tests]);
  const wrong = useMemo(() => (isAll ? wrongCells(run) : null), [isAll, run]);

  const testOne = (input: Pair) => {
    setInput(input);
    setTests((now) => addTests(now, [input]));
    setLast(input);
  };
  const testMany = (below: number) => {
    setTests((now) => addTests(now, sampleTests(seed, SAMPLE, below)));
    setSeed((now) => now + 1);
    setLast(null);
  };
  const reset = () => {
    setTests(FIRST_TESTS);
    setLast(null);
    setIsAll(false);
  };

  return (
    <figure className="my-8 border border-hairline" aria-label="테스트가 확인한 칸과 확인하지 않은 칸">
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">
        두 수의 평균을 구하는 함수예요. 테스트를 더 찍어 버그를 찾아보세요
      </figcaption>
      <noscript><StillMap /></noscript>
      <div className="needs-script">
        <fieldset className="flex flex-wrap items-center gap-2 px-4 py-3">
          <legend className="sr-only">평균을 구하는 코드 고르기</legend>
          {AVERAGES.map(({ name }, i) => (
            <label key={name} className="pick-chip">
              <input type="radio" autoComplete="off" name={`${group}-code`} className="sr-only" checked={picked === i} onChange={() => setPicked(i)} />
              {name}
            </label>
          ))}
          <code className="basis-full pt-1 font-code text-sm text-on-surface">
            <span className="block">fn avg(a: u8, b: u8) -&gt; u8 {"{"}</span>
            <span className="block pl-5">{code}</span>
            <span className="block">{"}"}</span>
          </code>
        </fieldset>
        <div className="grid border-t border-hairline sm:grid-cols-2">
          <CoverageMap results={results} wrong={wrong} onPick={testOne} />
          <div className="flex min-w-0 flex-col gap-3 px-4 pb-4 sm:border-l sm:border-hairline sm:pt-4">
            <div>
              <Slider name="a" value={a} onChange={(value) => setInput([value, b])} />
              <Slider name="b" value={b} onChange={(value) => setInput([a, value])} />
            </div>
            <button type="button" className="stage-control" onClick={() => testOne([a, b])}>이 입력으로 테스트</button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="stage-control" onClick={() => testMany(SMALL)}>작은 수 {SAMPLE}개</button>
              <button type="button" className="stage-control" onClick={() => testMany(256)}>아무 수 {SAMPLE}개</button>
            </div>
            <button type="button" className="stage-control" onClick={reset}>처음으로</button>
          </div>
        </div>
        <fieldset className="flex flex-wrap items-center gap-2 border-t border-hairline px-4 py-3">
          <legend className="sr-only">어디까지 확인할지 고르기</legend>
          {["고른 입력만", "모든 칸"].map((name, i) => (
            <label key={name} className="pick-chip">
              <input type="radio" autoComplete="off" name={`${group}-scope`} className="sr-only" checked={isAll === (i === 1)} onChange={() => setIsAll(i === 1)} />
              {name}
            </label>
          ))}
        </fieldset>
        <p role="status" className="min-h-32 border-t border-hairline px-4 py-4 text-[15px] leading-relaxed text-on-surface-variant sm:min-h-24">
          <Status results={results} wrong={wrong && { total: wrong.length, first: wrong.length > 0 ? runTest(run, pairOf(wrong[0])) : null }} last={last && runTest(run, last)} />
        </p>
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">
        가로가 a, 세로가 b이고 한 칸이 입력 한 쌍이에요. 동그라미는 통과, 가위표는 실패인데 잘 보이게 키운 표시라 실제로 확인한 곳은 그 가운데 한 칸이에요. 넘친 값은 Rust의 기본 릴리스 빌드처럼 접어서 계산했어요.{" "}
        <strong className="font-semibold text-on-surface">증명은 이렇게 칸을 하나씩 돌려 보는 방법이 아니에요.</strong> 규칙을 따라 추론해서, 칸이 셀 수 없이 많아도 한꺼번에 다뤄요.
      </p>
    </figure>
  );
}
