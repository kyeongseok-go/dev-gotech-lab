import type { CSSProperties, ReactNode } from "react";
import type { Figure, NumberRow } from "./story";

/** 막대 길이 — 0에서 시작하고, 아주 작은 값도 자리는 보이게 CSS 가 최소 폭을 준다 */
const length = (ratio: number) => ({ "--len": `${Math.min(100, ratio * 100).toFixed(2)}%` }) as CSSProperties;

const clauseText = (row: NumberRow) => `${row.before}${row.value}${row.after}`;

/** 숫자가 놓인 원래 구절 — 숫자만 굵게 */
function Clause({ row }: { row: NumberRow }) {
  if (!row.before.trim() && !row.after.trim()) return null;
  return (
    <p className="cn-clause">
      {row.before}
      {row.before && <b>{row.value}</b>}
      {row.after}
    </p>
  );
}

/** 여러 값이 같은 구절에서 나왔으면 구절은 한 번만, 마지막 값 아래에 적는다 */
function SharedClause({ rows, index }: { rows: NumberRow[]; index: number }) {
  const row = rows[index];
  const text = clauseText(row);
  const isSame = (other: NumberRow | undefined) => other !== undefined && clauseText(other) === text;
  if (isSame(rows[index + 1])) return null;
  return isSame(rows[index - 1]) ? <p className="cn-clause">{text}</p> : <Clause row={row} />;
}

function Bars({ figure }: { figure: Extract<Figure, { kind: "bars" }> }) {
  return (
    <>
      <figcaption className="cn-fig-cap">{figure.caption}</figcaption>
      <ul className="cn-bars">
        {figure.rows.map((row, i) => (
          <li key={row.name} data-main={i === 0 || undefined}>
            <span className="cn-bar-name">{row.name}</span>
            <span className="cn-bar-value">{row.value}</span>
            <span aria-hidden className="cn-track" style={length(row.ratio)} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Shares({ figure }: { figure: Extract<Figure, { kind: "shares" }> }) {
  const hasCut = figure.rows.some((r) => r.cut);
  return (
    <>
      <ul className="cn-shares" data-single={figure.rows.length === 1 || undefined}>
        {figure.rows.map((row, i) => (
          <li key={row.value}>
            <span className="cn-big">{row.value}</span>
            <span aria-hidden className="cn-share" data-cut={row.cut || undefined} style={length(row.percent / 100)} />
            <SharedClause rows={figure.rows} index={i} />
          </li>
        ))}
      </ul>
      <figcaption className="cn-fig-cap">
        {hasCut ? "막대 전체가 이전 수준(100%), 빗금이 줄어든 몫이에요." : "막대 전체가 100%예요."}
      </figcaption>
    </>
  );
}

function Multiple({ figure }: { figure: Extract<Figure, { kind: "multiple" }> }) {
  return (
    <>
      <ul className="cn-bars">
        <li data-main>
          <span className="cn-big">{figure.row.value}</span>
          <span aria-hidden className="cn-track" style={length(1)} />
        </li>
        <li>
          <span className="cn-bar-name">비교 기준 (1배)</span>
          <span aria-hidden className="cn-track" style={length(1 / figure.ratio)} />
        </li>
      </ul>
      <Clause row={figure.row} />
    </>
  );
}

function Numbers({ figure }: { figure: Extract<Figure, { kind: "numbers" }> }) {
  return (
    <ul className="cn-numbers" data-single={figure.rows.length === 1 || undefined}>
      {figure.rows.map((row, i) => (
        <li key={row.value}>
          <span className="cn-big">{row.value}</span>
          <SharedClause rows={figure.rows} index={i} />
        </li>
      ))}
    </ul>
  );
}

function Flow({ figure }: { figure: Extract<Figure, { kind: "flow" }> }) {
  return (
    <ol className="cn-flow" data-changed={figure.changed || undefined}>
      {figure.steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}

function Route({ figure }: { figure: Extract<Figure, { kind: "route" }> }) {
  return (
    <ol className="cn-route">
      {figure.steps.map((step) => (
        <li key={step.name}>
          <b>{step.name}</b>
          <span>{step.note}</span>
        </li>
      ))}
    </ol>
  );
}

function draw(figure: Figure): ReactNode {
  switch (figure.kind) {
    case "bars":
      return <Bars figure={figure} />;
    case "shares":
      return <Shares figure={figure} />;
    case "multiple":
      return <Multiple figure={figure} />;
    case "numbers":
      return <Numbers figure={figure} />;
    case "flow":
      return <Flow figure={figure} />;
    case "route":
      return <Route figure={figure} />;
  }
}

/** 카드 내용에서 고른 도판 하나. 값은 모두 글자로도 읽히고, 막대는 보조 표현이다 */
export function StoryFigure({ figure }: { figure: Figure }) {
  return (
    <figure className="cn-figure" data-kind={figure.kind}>
      {draw(figure)}
    </figure>
  );
}
