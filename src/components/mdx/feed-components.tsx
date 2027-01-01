import { type ComponentProps, Fragment, type ReactNode } from "react";
import { FeedAgentSplit } from "./agent-feed";
import { AI_BASICS, AI_BASICS_GROUPS } from "@/lib/ai-basics";
import { DEFAULT_LANG, type Lang } from "@/lib/i18n/config";
import { FIGURE_TEXT } from "@/lib/i18n/figures";
import type { Callout } from "./callout";
import type { ClipPair } from "./clip-pair";
import type { FlowSteps } from "./flow-steps";
import { FIX_COLUMNS, fixRows, TAKES } from "@/lib/asr-live";
import { LIVE_NOTE, VOICE_CREDIT } from "@/lib/asr-takes";
import { SCORE_COLUMNS, SCORE_NOTE, scoreRows } from "@/lib/asr-totals";
import { explainRace, LAST_SECOND, RACE_COLUMNS, RACE_NOTE, raceRows, SERVERS } from "@/lib/bun-race";
import { CASES, wayRow, WAYS_COLUMNS, WAYS_NOTE } from "@/lib/bun-ways";
import { brokenName, connect, explain, FIRST_CARD_ALT, MODE_NAMES, STATES } from "@/lib/first-card";
import { MIDDLE_FRAME_ALT, PLAN_NAMES, TABLE_SPOTS, tableCell } from "@/lib/middle-frame";
import { stepsOf, WORDS } from "@/lib/font-rules";
import { FeedReviewGates } from "./review-feed";
import { EDITS, outcomeRows, SHOP_NOTE } from "@/lib/blood-tests";
import { ALL_SENTENCES, LAB_NOTE, START } from "@/lib/next-word";
import { SIGN_IN } from "@/lib/nomodem";
import { CHECKS, PHONE_APPS, ROUTE_COLUMNS, ROUTE_NOTE, routeRows } from "@/lib/phone-dive";
import { BARED_ALT, SAMPLE_NOTE, SPOT_COLUMNS, spotRow, SPOTS } from "@/lib/png-sample";
import { clashOf, comboOf, COMPUTERS, JOBS as WRITE_JOBS, KEYS_NOTE } from "@/lib/quick-write";
import { explainSift, PIECES, SIFT_NOTE, SIFTS, todosOf } from "@/lib/rage-sifter";
import { clipScene } from "@/lib/shorts-clips";
import { BENCH_COLUMNS, BENCH_NOTE, benchRow, type CondId, RUNS, SHEETS, shotOf, TASKS as BENCH_TASKS } from "@/lib/skill-bench";
import { SCENES, trialRows, TRIALS } from "@/lib/skill-effect";
import { LAB_NOTE as TOKEN_NOTE, TABLE_COLUMNS, tableRows } from "@/lib/token-split";
import { LAB_NOTE as ASK_NOTE, TABLE_COLUMNS as ASK_COLUMNS, tableRows as askRows } from "@/lib/ask-well";
import { LAB_NOTE as CHECK_NOTE, SHEET_TEXT, SPOT_COLUMNS as CHECK_COLUMNS, spotRows as checkRows, toneLines as checkToneLines } from "@/lib/check-spots";
import { LAB_NOTE as CUTOFF_NOTE, outcomeLines as cutoffLines, TABLE_COLUMNS as CUTOFF_COLUMNS, tableRows as cutoffRows } from "@/lib/cutoff-band";
import { LAB_NOTE as WINDOW_NOTE, outcomeLines, TABLE_COLUMNS as WINDOW_COLUMNS, tableRows as windowRows } from "@/lib/context-window";
import { FILMS, STAGES, TIME_CAVEAT, TIME_SUMMARY, inMinutes, minutes, totalMinutes } from "@/lib/shorts-time";
import { PATH_COLUMNS, PATH_NOTE, pathRow, PATHS } from "@/lib/ts-mapper-path";
import { TRIALS as UNIT_TRIALS, UNITS_COLUMNS, UNITS_NOTE, unitsRow } from "@/lib/ts-mapper-units";
import { explainRipple, PLACE_WORDS, RECOVERIES, RECOVERY_NOTE, RIPPLE_NOTE, rippleScene, UV_VERSIONS, WAYS } from "@/lib/uv-ripple";
import { PACKAGES, SHELF_COLUMNS, SHELF_NOTE, shelfRow } from "@/lib/uv-shelf";

type CalloutProps = ComponentProps<typeof Callout>;

function FeedCallout({ type = "info", children, lang = DEFAULT_LANG }: CalloutProps) {
  const labels = FIGURE_TEXT[lang].callout;
  return (
    <blockquote>
      <p><strong>{labels[type] ?? labels.info}</strong></p>
      {children}
    </blockquote>
  );
}

function FeedFlowSteps({ title, actors, steps, lang = DEFAULT_LANG }: ComponentProps<typeof FlowSteps>) {
  const text = FIGURE_TEXT[lang];
  return (
    <>
      <p><strong>{title}</strong></p>
      <ol>
        {steps.map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>{" "}
            ({step.from === step.to ? text.flowInside(actors[step.from]) : `${actors[step.from]} → ${actors[step.to]}`})
            <br />
            {step.body}
            {step.data && <><br />{text.flowData}: {step.data}</>}
          </li>
        ))}
      </ol>
    </>
  );
}

function FeedErrorPath() {
  return (
    <>
      <p><strong>위치 짝에 따라 tsc가 적은 자리</strong> 원본 10행에 있는 같은 잘못을 네 가지로 돌렸어요. {PATH_NOTE}</p>
      <table>
        <thead><tr>{PATH_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{PATHS.map((path) => <tr key={path.id}>{pathRow(path).map((cell, i) => <td key={PATH_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </>
  );
}

function FeedUnitBoard() {
  return (
    <>
      <p><strong>글자 세는 단위를 착각한 열두 가지 결과</strong> {UNITS_NOTE}</p>
      <table>
        <thead><tr>{UNITS_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{UNIT_TRIALS.map((trial) => <tr key={trial.key}>{unitsRow(trial).map((cell, i) => <td key={UNITS_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </>
  );
}

function FeedHearAndFix() {
  return (
    <>
      <p><strong>소리를 더 듣고 앞 글자를 고친 순간</strong> {LIVE_NOTE} 음성: {VOICE_CREDIT.name}, {VOICE_CREDIT.license}</p>
      {TAKES.map((take) => (
        <Fragment key={take.id}>
          <p>읽은 문장: {take.truth}</p>
          <table>
            <thead><tr>{FIX_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
            <tbody>{fixRows(take).map((cells) => <tr key={cells[0]}>{cells.map((cell, i) => <td key={FIX_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </Fragment>
      ))}
    </>
  );
}

function FeedScoreRules() {
  return (
    <>
      <p><strong>채점 규칙마다 달라지는 글자 오류율</strong> {SCORE_NOTE}</p>
      <table>
        <thead><tr>{SCORE_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{scoreRows().map(({ key, cells }) => <tr key={key}>{cells.map((cell, i) => <td key={SCORE_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </>
  );
}

function FeedCatchUp() {
  return (
    <>
      <p><strong>서버를 켜고 나서 처리한 요청 수</strong> {RACE_NOTE}</p>
      <table>
        <thead><tr>{RACE_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{raceRows().map(({ key, cells }) => <tr key={key}>{cells.map((cell, i) => <td key={RACE_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <ul>{SERVERS.map((server) => <li key={server.id}><strong>{server.name}, 15초</strong>: {explainRace(server, LAST_SECOND, false)}</li>)}</ul>
    </>
  );
}

function FeedThreeWays() {
  return (
    <>
      <p><strong>코드마다 세 방식의 결과</strong> {WAYS_NOTE}</p>
      <table>
        <thead><tr>{WAYS_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{CASES.map((one) => <tr key={one.id}>{wayRow(one).map((cell, i) => <td key={WAYS_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </>
  );
}

/** 영상 대신 정지 그림과 장면 설명. 설명에 "왼쪽, 오른쪽"이 나오므로 화면처럼 나란히 둔다 */
function FeedClipPair({ scene }: ComponentProps<typeof ClipPair>) {
  const { title, clips, note } = clipScene(scene);
  return (
    <>
      <p><strong>{title}</strong> (영상의 정지 그림)</p>
      <table>
        <thead><tr>{clips.map(({ name }) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>
          {/* eslint-disable-next-line @next/next/no-img-element -- 리더에는 원본 주소만 있으면 된다 */}
          <tr>{clips.map(({ name, src }) => <td key={name}><img src={`${src}.webp`} alt={`${name}의 정지 그림`} width={270} height={480} /></td>)}</tr>
          <tr>{clips.map(({ name, alt }) => <td key={name}>{alt}</td>)}</tr>
        </tbody>
      </table>
      <p>{note}</p>
    </>
  );
}

/** 단추로 바꿔 보던 두 범위를 한 표에 편다. 완성 뒤에 고치지 않은 편은 한 칸이면 된다 */
const TIME_COLUMNS = FILMS.flatMap((film) => [
  { film, hasLater: false, head: `${film.name} 편, 첫 완성까지` },
  ...(Object.keys(film.later).length > 0 ? [{ film, hasLater: true, head: `${film.name} 편, 나중에 고친 시간까지` }] : []),
]);

function FeedMakingTime() {
  return (
    <>
      <p><strong>두 편을 만드는 데 걸린 시간</strong></p>
      <table>
        <thead><tr><th>하는 일</th>{TIME_COLUMNS.map(({ head }) => <th key={head}>{head}</th>)}</tr></thead>
        <tbody>
          {STAGES.map(({ id, label }) => (
            <tr key={id}><th>{label}</th>{TIME_COLUMNS.map(({ film, hasLater, head }) => <td key={head}>{inMinutes(minutes(film, id, hasLater))}</td>)}</tr>
          ))}
          <tr><th>합계</th>{TIME_COLUMNS.map(({ film, hasLater, head }) => <td key={head}>약 {inMinutes(totalMinutes(film, hasLater))}</td>)}</tr>
        </tbody>
      </table>
      <p>{TIME_SUMMARY.first} {TIME_SUMMARY.later}</p>
      <p>{TIME_CAVEAT}</p>
    </>
  );
}

/** 골라 보던 조건을 한 표에 편다. 실험마다 조건이 다르므로 설명을 먼저 둔다 */
function FeedSkillTrials() {
  return (
    <>
      <p><strong>세 실험의 조건과 모든 숫자</strong></p>
      <ul>{TRIALS.map(({ id, name, setup }) => <li key={id}><strong>{name}</strong>: {setup}</li>)}</ul>
      <table>
        <thead><tr><th>실험</th><th>무엇을</th><th>조건</th><th>값</th></tr></thead>
        <tbody>
          {trialRows().map(({ trial, view, label, text }) => (
            <tr key={`${trial}-${view}-${label}`}><td>{trial}</td><td>{view}</td><td>{label}</td><td>{text}</td></tr>
          ))}
        </tbody>
      </table>
      <p>세 실험은 과제, 모델, 채점이 모두 달라서 같은 실험 안에서만 견줘야 해요.</p>
    </>
  );
}

function FeedSkillPath() {
  return (
    <>
      <p><strong>내 스킬은 어디서 막혔나요?</strong></p>
      <ul>{SCENES.map(({ pick, title, evidence, todo }) => <li key={pick}><strong>{title}</strong> {evidence} 해 볼 일: {todo}</li>)}</ul>
    </>
  );
}

function FeedSignInStage() {
  return (
    <>
      <p><strong>4G에 접속하는 여덟 단계</strong></p>
      <ol>{SIGN_IN.map(({ title, body }) => <li key={title}><strong>{title}</strong> {body}</li>)}</ol>
    </>
  );
}

function FeedFirstCard() {
  return (
    <>
      <p><strong>카드 한 장을 못 읽으면 열쇠와 이름의 주인이 어떻게 되나요?</strong> 이해를 돕는 모형이고, 실제 인증서나 에어드롭을 다루지 않아요.</p>
      <p>{FIRST_CARD_ALT}</p>
      <table>
        <thead><tr><th>못 읽을 카드</th><th>코드</th><th>열쇠</th><th>이름</th><th>설명</th></tr></thead>
        <tbody>
          {STATES.map(({ mode, broken }) => {
            const result = connect(mode, broken);
            return <tr key={`${mode}-${broken}`}><td>{brokenName(broken)}</td><td>{MODE_NAMES[mode]}</td><td>{result?.key ?? "연결 끊음"}</td><td>{result?.name ?? "연결 끊음"}</td><td>{explain(mode, broken)}</td></tr>;
          })}
        </tbody>
      </table>
    </>
  );
}

function FeedMiddleFrame() {
  return (
    <>
      <p><strong>화면이 뒤집히는 도중에 어디를 뚫나요?</strong> 옆에서 본 단면으로 계산한 값이에요.</p>
      <p>{MIDDLE_FRAME_ALT}</p>
      <table>
        <thead><tr><th>스크롤</th><th>{PLAN_NAMES.first}</th><th>{PLAN_NAMES.room}</th></tr></thead>
        <tbody>{TABLE_SPOTS.map((scroll) => <tr key={scroll}><td>{scroll}%</td><td>{tableCell(scroll, "first")}</td><td>{tableCell(scroll, "room")}</td></tr>)}</tbody>
      </table>
    </>
  );
}

/** 한 단계씩 넘기던 도판을 낱말마다 차례로 편다 */
function FeedGlyphStage() {
  return (
    <>
      <p><strong>글자가 규칙 표를 지나 물드는 과정</strong></p>
      {WORDS.map((word) => (
        <Fragment key={word.id}>
          <p>{word.text}</p>
          <ol>{stepsOf(word).map(({ view, title, body }) => <li key={view}><strong>{title}</strong> {body}</li>)}</ol>
        </Fragment>
      ))}
    </>
  );
}

function FeedSharedShelf() {
  return (
    <>
      <p><strong>버전을 하나 올리면 창고에 무엇이 더 쌓이나요?</strong> {SHELF_NOTE}</p>
      <table>
        <thead><tr>{SHELF_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{PACKAGES.map((pack) => <tr key={pack.name}>{shelfRow(pack).map((cell, i) => <td key={SHELF_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </>
  );
}

/** 방식별로 번지는 범위는 본문 표에 있으므로 하드링크의 까닭과 되돌리기만 싣는다 */
function FeedEditRipple() {
  const edited = { method: "hardlink", way: "in-place", isEdited: true, recovery: null } as const;
  const outcome = (version: (typeof UV_VERSIONS)[number], recovery: (typeof RECOVERIES)[number]["value"]) =>
    rippleScene({ ...edited, version, recovery }).places.filter(({ id }) => id.startsWith("new"))
      .map(({ pkg, isChanged }) => `${pkg} ${isChanged ? PLACE_WORDS.stillChanged : PLACE_WORDS.restored}`).join(", ");
  return (
    <>
      <p><strong>하드링크로 깔고 alpha의 파일 하나를 고치면 어디까지 번지나요?</strong> {RIPPLE_NOTE}</p>
      <ul>
        {UV_VERSIONS.flatMap((version) => WAYS.map(({ value, name }) => (
          <li key={`${version}-${value}`}><strong>{version}, {name}</strong>: {explainRipple({ ...edited, version, way: value })}</li>
        )))}
      </ul>
      <p>제자리에서 고친 뒤 되돌려 본 결과예요. {RECOVERY_NOTE}</p>
      <table>
        <thead><tr><th>되돌리는 방법</th>{UV_VERSIONS.map((version) => <th key={version}>{version}</th>)}</tr></thead>
        <tbody>{RECOVERIES.map(({ value, name }) => <tr key={value}><td>{name}</td>{UV_VERSIONS.map((version) => <td key={version}>{outcome(version, value)}</td>)}</tr>)}</tbody>
      </table>
    </>
  );
}

function FeedAlphaStage() {
  return (
    <>
      <p><strong>시험 그림의 세 점에 적힌 값</strong> 셋 다 알파가 0이라 안 보이지만 색은 남아 있어요. 알파를 255로 올리면 이렇게 돼요: {BARED_ALT}</p>
      <table>
        <thead><tr>{SPOT_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{SPOTS.map((spot) => <tr key={spot.id}>{spotRow(spot).map((cell, i) => <td key={SPOT_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <p>{SAMPLE_NOTE}</p>
    </>
  );
}

function FeedPhoneRoutes() {
  return (
    <>
      <p><strong>앱과 AI에 따라 내 화면이 가는 곳</strong> {ROUTE_NOTE}</p>
      <table>
        <thead><tr>{ROUTE_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{routeRows().map((row) => <tr key={row.slice(0, 2).join(" ")}>{row.map((cell, i) => <td key={ROUTE_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <ul>{PHONE_APPS.map(({ name, needs, install }) => <li key={name}>{name}: {needs}. 받는 곳은 {install}</li>)}</ul>
    </>
  );
}

function FeedBloodRerun() {
  return (
    <>
      <p><strong>고친 곳에 따라 다시 도는 시험</strong> {SHOP_NOTE}</p>
      <ul>
        {EDITS.map((edit) => <li key={edit.id}>{edit.name}(<code>{edit.code}</code>). {outcomeRows(edit).join(", ")}. {edit.told}</li>)}
      </ul>
    </>
  );
}

function FeedPreflightCheck() {
  return (
    <>
      <p><strong>깔기 전 확인표</strong></p>
      <ol>{CHECKS.map(({ id, ask, why }) => <li key={id}>{ask}<br />{why}</li>)}</ol>
    </>
  );
}

function FeedQuickWriteKeys() {
  return (
    <>
      <p><strong>빠른 쓰기에서 누를 키</strong> {KEYS_NOTE}</p>
      {COMPUTERS.map((computer) => (
        <ul key={computer.id}>
          {WRITE_JOBS.map((job) => <li key={job.id}>{computer.name}, {job.name}: {comboOf(job, computer)}. {job.then} {job.result} {clashOf(job, computer)}</li>)}
        </ul>
      ))}
    </>
  );
}

function FeedRageSifter() {
  return (
    <>
      <p><strong>화난 말에서 조건 골라내기</strong> {SIFT_NOTE}</p>
      <blockquote>{PIECES.map(({ kind, text }) => <span key={text}>{kind === "ask" ? <strong>{text}</strong> : text}{" "}</span>)}</blockquote>
      <ul>{SIFTS.map(({ id, name }) => <li key={id}>{name}: {explainSift(id)}</li>)}</ul>
      <ol>{todosOf(PIECES).map((todo) => <li key={todo}>{todo}</li>)}</ol>
    </>
  );
}

/** 눌러서 뽑는 대신, 같은 시작에서 나올 수 있는 문장을 모두 편다 */
function FeedNextWordLab() {
  return (
    <>
      <p><strong>{`"${START}"`} 뒤에 낱말을 하나씩 이어 붙이면</strong> 같은 시작에서 이런 문장들이 나올 수 있어요. 사이트에서는 직접 고르거나 주사위로 뽑아 볼 수 있어요.</p>
      <ul>{ALL_SENTENCES.map((sentence) => <li key={sentence}>{sentence}</li>)}</ul>
      <p>{LAB_NOTE}</p>
    </>
  );
}

/** 고르는 대신, 세어 둔 예문을 모두 표로 편다 */
function FeedTokenSplitLab() {
  return (
    <>
      <p><strong>예문을 토큰으로 쪼갠 표</strong> 사이트에서는 예문을 골라 토막을 색으로 볼 수 있어요. 글자 중간에서 갈린 토막은 그 글자의 앞쪽, 뒤쪽이라고 적었어요.</p>
      <table>
        <thead><tr>{TABLE_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{tableRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={TABLE_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <p>{TOKEN_NOTE}</p>
    </>
  );
}

/** 누르는 대신, 차례마다 읽는 양과 설정마다의 마지막 답을 표와 글로 편다 */
function FeedContextWindowLab() {
  return (
    <>
      <p><strong>대화가 쌓이는 창</strong> 말을 보낼 때마다 AI는 창에 든 대화를 처음부터 다시 읽어요. 사이트에서는 한마디씩 보내며 블록이 쌓이고 밀려나는 모습을 볼 수 있어요.</p>
      <table>
        <thead><tr>{WINDOW_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{windowRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={WINDOW_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <ul>{outcomeLines().map((line) => <li key={line}>{line}</li>)}</ul>
      <p>{WINDOW_NOTE}</p>
    </>
  );
}

/** 켜고 끄는 대신, 칸을 위에서부터 하나씩 켰을 때의 요청문을 표로 편다. AI의 답은 싣지 않는다 */
function FeedAskWellLab() {
  return (
    <>
      <p><strong>한 줄 요청에 칸 채우기</strong> 한 줄짜리 요청에 문장을 하나씩 더하면 요청문이 이렇게 채워져요. 사이트에서는 칸을 켜고 끄며 요청문이 달라지는 모습을 보고 복사할 수 있어요.</p>
      <table>
        <thead><tr>{ASK_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{askRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={ASK_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <p>{ASK_NOTE}</p>
    </>
  );
}

/** 띠를 옮기는 대신, 확인한 모델의 학습 마감 표와 마감 앞뒤의 네 가지 경우를 편다. AI의 답은 싣지 않는다 */
function FeedCutoffBandLab() {
  return (
    <>
      <p><strong>학습 마감과 검색을 보는 날짜 띠</strong> 모델마다 배운 글이 끝나는 때가 있어요. 사이트에서는 열두 달의 띠에서 질문이 묻는 달을 옮기고 검색을 붙였다 떼며, 그 달의 일에 무엇으로 닿는지 볼 수 있어요.</p>
      <table>
        <thead><tr>{CUTOFF_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{cutoffRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={CUTOFF_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <ul>{cutoffLines().map((line) => <li key={line}>{line}</li>)}</ul>
      <p>{CUTOFF_NOTE}</p>
    </>
  );
}

/** 누르는 대신, 지어낸 글과 그 안의 확인할 곳을 표로 편다. AI에게 받은 답은 싣지 않는다 */
function FeedCheckSpotsLab() {
  return (
    <>
      <p><strong>확인할 곳에 형광펜 칠하기</strong> 아래는 연습용으로 지어낸 글이에요. 사이트에서는 이 글에서 확인해야 할 토막을 눌러 칠하고, 무엇으로 확인하는지 볼 수 있어요.</p>
      <blockquote><p>{SHEET_TEXT}</p></blockquote>
      <table>
        <thead><tr>{CHECK_COLUMNS.map((name) => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{checkRows().map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={CHECK_COLUMNS[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
      <ul>{checkToneLines().map((line) => <li key={line}>{line}</li>)}</ul>
      <p>{CHECK_NOTE}</p>
    </>
  );
}

function FeedTryIt({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <blockquote>
      <p><strong>3분 실습</strong> {title}</p>
      {children}
    </blockquote>
  );
}

/** 리더에서는 어느 편이 공개됐는지 가리지 않고 질문만 싣는다 */
function FeedAiBasicsMap() {
  return (
    <>
      {AI_BASICS_GROUPS.map(({ name, parts }) => (
        <Fragment key={name}>
          <p><strong>{name}</strong></p>
          <ul>{AI_BASICS.filter(({ part }) => parts.includes(part)).map(({ part, question }) => <li key={part}>{String(part).padStart(2, "0")}. {question}</li>)}</ul>
        </Fragment>
      ))}
    </>
  );
}

/** 골라 보던 아홉 번을 한 표에 펴고, 캡처는 주소로 잇는다 */
function FeedSkillBench() {
  return (
    <>
      <p><strong>같은 주문을 조건만 바꿔 돌린 아홉 번</strong></p>
      <ul>{BENCH_TASKS.map(({ id, name, order }) => <li key={id}><strong>{name}</strong>: {order}</li>)}</ul>
      <table>
        <thead><tr>{BENCH_COLUMNS.map((name) => <th key={name}>{name}</th>)}<th>캡처</th></tr></thead>
        <tbody>
          {RUNS.map((run) => (
            <tr key={run.id}>
              {benchRow(run).map((cell, i) => <td key={BENCH_COLUMNS[i]}>{cell}</td>)}
              <td><a href={shotOf(run, "desk").src}>큰 화면</a>, <a href={shotOf(run, "phone").src}>휴대폰</a></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>{BENCH_NOTE}</p>
    </>
  );
}

function FeedSkillSheet({ cond }: { cond: CondId }) {
  const { src, width, height, alt } = SHEETS[cond];
  // eslint-disable-next-line @next/next/no-img-element
  return <p><img src={src} width={width} height={height} alt={alt} /></p>;
}

/**
 * RSS 본문에서 MDX 컴포넌트를 대신하는 글. 리더에서는 스크립트와 꾸밈이 동작하지 않는다.
 * mdx-content.tsx 에 컴포넌트를 더하면 여기에도 더한다. 공개 글이 여기 없는 컴포넌트를 쓰면 빌드가 실패한다.
 * @param lang 번역본 피드의 언어. 번역이 끝난 도판(src/lib/i18n/figures.ts)만 그 언어 문구로 나온다
 */
export function feedComponents(postUrl: string, lang: Lang = DEFAULT_LANG) {
  /** 만져야 뜻이 통하는 도판: 안에 든 글은 살리고, 도판 자리에는 안내와 원문 링크를 둔다 */
  const interactive = (name: string) =>
    function FeedFigureNote({ children }: { children?: ReactNode }) {
      return (
        <>
          {children}
          <p>만져 보는 도판({name})은 사이트에서 볼 수 있어요. <a href={postUrl}>원문에서 보기</a></p>
        </>
      );
    };

  return {
    Callout: (props: CalloutProps) => FeedCallout({ ...props, lang }),
    FlowSteps: (props: ComponentProps<typeof FlowSteps>) => FeedFlowSteps({ ...props, lang }),
    ErrorPath: FeedErrorPath,
    UnitBoard: FeedUnitBoard,
    AlphaStage: FeedAlphaStage,
    PngChecker: interactive("내 PNG에 숨은 배경 확인하고 지우기"),
    HearAndFix: FeedHearAndFix,
    ScoreRules: FeedScoreRules,
    CatchUp: FeedCatchUp,
    ThreeWays: FeedThreeWays,
    ClipPair: FeedClipPair,
    MakingTime: FeedMakingTime,
    SkillTrials: FeedSkillTrials,
    SkillPath: FeedSkillPath,
    ClickStage: interactive("클릭 한 번을 그림으로 보기"),
    ProductLineup: interactive("프로그램마다 내 화면이 가는 길"),
    GlanceLab: interactive("화면을 보는 간격과 놓치는 알림"),
    ApprovalLab: interactive("승인 창이 숨은 지시를 막는지 시험하기"),
    BloodRerunLab: FeedBloodRerun,
    PhoneRoutes: FeedPhoneRoutes,
    PreflightCheck: FeedPreflightCheck,
    QuickWriteKeys: FeedQuickWriteKeys,
    RageSifter: FeedRageSifter,
    PickleStage: interactive("피클에게 맡긴 일이 흘러가는 길"),
    SeesLab: interactive("내 정보가 누구에게 보이는지 확인하기"),
    ConsentLab: interactive("결제 금액이 바뀌면 다시 묻는지 확인하기"),
    CompareErrands: interactive("맡길 일에 따라 먼저 시도해 볼 서비스 찾기"),
    CompareGround: interactive("세 서비스가 어디까지 닿는지 그린 지도"),
    CompareStops: interactive("세 서비스가 멈추고 묻는 자리"),
    CoverageLab: interactive("테스트가 확인한 칸과 확인하지 않은 칸"),
    ContractLab: interactive("계약을 바꾸면 어떤 구현이 통과하는지 확인하기"),
    TrustLayers: interactive("Rattle의 증명이 닿는 층과 믿어야 하는 층"),
    SkillChain: interactive("스킬 하나를 깔면 이어지는 일"),
    SkillSpotter: interactive("지어낸 스킬 설명서에서 수상한 줄 찾기"),
    IqLab: interactive("전파를 숫자로 읽을 때 점이 도는 모습"),
    DeadlineLab: interactive("부탁을 받고 4ms 뒤에 답하는 시간표"),
    SignInStage: FeedSignInStage,
    FirstCard: FeedFirstCard,
    MiddleFrame: FeedMiddleFrame,
    FontEditor: interactive("상투어를 알아보는 글꼴로 직접 써 보기"),
    GlyphStage: FeedGlyphStage,
    ReviewGates: FeedReviewGates,
    AgentSplit: FeedAgentSplit,
    SharedShelf: FeedSharedShelf,
    EditRipple: FeedEditRipple,
    NextWordLab: FeedNextWordLab,
    TokenSplitLab: FeedTokenSplitLab,
    ContextWindowLab: FeedContextWindowLab,
    AskWellLab: FeedAskWellLab,
    CutoffBandLab: FeedCutoffBandLab,
    CheckSpotsLab: FeedCheckSpotsLab,
    TryIt: FeedTryIt,
    AiBasicsMap: FeedAiBasicsMap,
    SkillBench: FeedSkillBench,
    SkillSheet: FeedSkillSheet,
  };
}
