import { AGENT_COUNTS, SOLO_MINUTES, split, TIME_AXIS, TOKEN_AXIS, type Work } from "@/lib/agent-split";

const TICKS = [0, 20, 40, 60, 80] as const;
const TOKEN_UNITS = Array.from({ length: TOKEN_AXIS }, (_, i) => i);

/** 막대는 폭이 아니라 transform 으로 옮기고 늘린다 */
const span = (from: number, length: number): React.CSSProperties => ({ transform: `translateX(${(from / TIME_AXIS) * 100}%) scaleX(${length / TIME_AXIS})` });

/** 일하는 에이전트. 일하는 시간보다 기다리는 시간이 길면 눈꺼풀이 내려온다 */
function Robot({ isLead, isSleepy }: { isLead: boolean; isSleepy: boolean }) {
  return (
    <svg viewBox="0 0 28 28" className="agent-robot" data-lead={isLead || undefined} data-sleepy={isSleepy || undefined}>
      <path d="M14 7V3" className="agent-line" />
      <circle cx="14" cy="3" r="2" className="agent-tip" />
      <rect x="3" y="7" width="22" height="18" rx="8" className="agent-head" />
      <circle cx="14" cy="16" r="5.5" className="agent-eye" />
      <circle cx="15.5" cy="17" r="2.5" className="agent-pupil" />
      <path d="M7.5 16.5a6.5 6.5 0 0 1 13 0z" className="agent-lid" />
    </svg>
  );
}

function Lane({ index, agents, work }: { index: number; agents: number; work: Work }) {
  const { share, merging } = split(work, agents);
  const isLead = index === 0;
  const isOn = index < agents;
  return (
    <div className="agent-lane" data-on={isOn || undefined}>
      <Robot isLead={isLead} isSleepy={!isLead && work.serial > share} />
      <span className="agent-track">
        <span className="agent-bar" data-kind={isLead ? "serial" : "wait"} style={span(0, work.serial)} />
        <span className="agent-bar" data-kind="share" style={span(work.serial, share)} />
        {isLead && <span className="agent-bar" data-kind="merge" style={span(work.serial + share, merging)} />}
      </span>
    </div>
  );
}

/** 에이전트마다 한 줄. 여덟 줄 자리를 늘 비워 두어 개수를 바꿔도 아래 글이 밀리지 않는다 */
export function AgentLanes({ work, agents }: { work: Work; agents: number }) {
  return (
    <div aria-hidden className="agent-board">
      <p className="agent-lead-name">총괄</p>
      <div className="agent-lanes">
        {AGENT_COUNTS.map((n) => <Lane key={n} index={n - 1} agents={agents} work={work} />)}
        <span className="agent-area"><span className="agent-solo" style={{ left: `${(SOLO_MINUTES / TIME_AXIS) * 100}%` }}><span>하나일 때 60분</span></span></span>
      </div>
      <div className="agent-axis">{TICKS.map((tick) => <span key={tick}>{tick}{tick === TIME_AXIS && "분"}</span>)}</div>
      <p className="agent-legend">
        <span data-kind="serial">나눌 수 없는 부분</span>
        <span data-kind="share">나눠 맡은 조각</span>
        <span data-kind="merge">맞추고 합치기</span>
        <span data-kind="wait">기다림</span>
      </p>
    </div>
  );
}

/** 토큰을 하나가 쓰는 양만큼 한 칸으로 쌓는다 */
export function TokenBar({ tokens }: { tokens: number }) {
  return (
    <div aria-hidden className="token-bar">
      <span className="token-fill" style={{ transform: `scaleX(${tokens / TOKEN_AXIS})` }} />
      {TOKEN_UNITS.map((n) => <span key={n} className="token-unit" />)}
    </div>
  );
}
