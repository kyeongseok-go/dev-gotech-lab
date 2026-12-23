export interface PostDates {
  /** 발행일 (ISO) */
  date: string;
  /** 내용을 마지막으로 고친 날 (ISO). 링크·오타만 손본 것은 적지 않는다 */
  updated?: string;
  /** 무엇을 고쳤는지 날짜별 한 줄 */
  changes: readonly { date: string; note: string }[];
}

/** "2026-12-23" → ISO. 다른 표기나 달력에 없는 날(2026-02-30)이면 null */
export function parseDay(text: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text) ? date.toISOString() : null;
}

/** 한국 시각의 오늘 "YYYY-MM-DD". 빌드 서버는 UTC 라서 따로 구한다 */
export function todayInSeoul(now = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(now);
}

/** 화면·JSON-LD·사이트맵이 함께 쓰는 마지막 수정일. 고친 적이 없으면 발행일 */
export function lastModified(post: Pick<PostDates, "date" | "updated">): string {
  return post.updated ?? post.date;
}

/** 수정일 표기의 잘못을 찾는다. 날짜만 바꾸고 무엇을 고쳤는지 안 적은 글은 빌드에서 막는다 */
export function updateProblems({ date, updated, changes }: PostDates, today = todayInSeoul()): string[] {
  if (!updated && changes.length === 0) return [];
  if (!updated) return ["changes 가 있으면 updated 도 적어야 합니다"];
  if (changes.length === 0) return ["updated 를 바꿨으면 changes 에 무엇을 고쳤는지 한 줄 적어야 합니다"];
  if (updated < date) return ["updated 가 발행일(date)보다 이릅니다"];
  const latest = changes.map((c) => c.date).reduce((a, b) => (a > b ? a : b));
  if (latest !== updated) return [`updated(${updated.slice(0, 10)})와 가장 최근 changes 날짜(${latest.slice(0, 10)})가 다릅니다`];
  return updated.slice(0, 10) > today ? [`updated(${updated.slice(0, 10)})가 오늘(${today})보다 뒤입니다`] : [];
}

/** 아직 오지 않은 발행일로 공개된 글을 찾는다. 초안은 앞날을 적어 둘 수 있다 */
export function publishProblems({ date, draft }: { date: string; draft: boolean }, today = todayInSeoul()): string[] {
  return !draft && date.slice(0, 10) > today ? [`date(${date.slice(0, 10)})가 오늘(${today})보다 뒤입니다`] : [];
}
