import "./compare.css";
import { type Proof, PROOF_NAMES } from "@/lib/compare";

/** 근거 종류. 색이 아니라 글자와 테두리 모양으로 구별한다 */
export function Proofs({ proofs }: { proofs: Proof[] }) {
  return (
    <span className="cmp-proofs">
      <span className="sr-only">근거: </span>
      {proofs.map((proof) => <span key={proof} className="cmp-proof" data-proof={proof}>{PROOF_NAMES[proof]}</span>)}
    </span>
  );
}

interface LabProps {
  label: string;
  title: string;
  legend: string;
  /** 라디오 묶음 이름. 도판마다 달라야 한다 */
  group: string;
  options: string[];
  /** 고르는 칸의 모양 */
  picks: "rows" | "tabs" | "stops";
  foot: string;
  /** 고른 결과를 한 줄로. 화면 읽기 프로그램에는 판 전체 대신 이것만 알린다 */
  says: string[];
  children: React.ReactNode[];
}

/**
 * 고르면 판이 바뀌는 도판의 뼈대. 고른 값은 라디오가 갖고, 보이는 판은 CSS(:has)가 정한다.
 * 그래서 브라우저로 보내는 JS 가 없고, JS 를 꺼도 고를 수 있다.
 */
export function PickLab({ label, title, legend, group, options, picks, foot, says, children }: LabProps) {
  return (
    <figure className="cmp-lab relative my-8 border border-hairline" aria-label={label}>
      <figcaption className="border-b border-hairline px-4 py-3 text-sm font-semibold text-on-surface">{title}</figcaption>
      <div className="cmp-body" data-picks={picks}>
        <fieldset className="cmp-picks">
          <legend className="sr-only">{legend}</legend>
          {options.map((option, i) => (
            <label key={option} className="cmp-pick">
              <input type="radio" name={group} data-pick={i} defaultChecked={i === 0} className="sr-only" />
              <span>{option}</span>
            </label>
          ))}
        </fieldset>
        <div className="min-w-0">
          {children.map((panel, i) => <div key={options[i]} data-panel={i} data-name={options[i]}>{panel}</div>)}
        </div>
      </div>
      <div aria-live="polite" className="sr-only">
        {says.map((say, i) => <p key={options[i]} data-panel={i}>{say}</p>)}
      </div>
      <p className="border-t border-hairline px-4 py-3 text-sm leading-relaxed text-on-surface-muted">{foot}</p>
    </figure>
  );
}
