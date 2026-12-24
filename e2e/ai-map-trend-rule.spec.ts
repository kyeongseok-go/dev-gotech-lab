/**
 * 뜨는 오픈소스 — 유행한 달을 계산하는 규칙(브라우저와 네트워크 없이 도는 단위 검사).
 */
import { addGains, burstOf, correctGaps, dailyFromWeeks, monthlyGains, openedOn, paceOf, settle } from "../scripts/ai-map-trends/burst.mjs";
import { expect, test } from "./support/fixtures";

const SUNDAY = Date.parse("2026-03-01T00:00:00Z") / 1000;
const gains = (counts: Record<string, number>) => new Map(Object.entries(counts));

test.describe("유행한 달 계산", () => {
  test("주 단위 응답을 하루씩 펴고 달로 더한다", () => {
    const weeks = [
      { week: SUNDAY + 4 * 7 * 86_400, total: 28, days: [1, 2, 3, 4, 5, 6, 7] },
      { week: SUNDAY, total: 7, days: [1, 1, 1, 1, 1, 1, 1] },
    ];
    const daily = dailyFromWeeks(weeks);
    expect(daily[0]).toEqual(["2026-03-01", 1]);
    expect(daily.at(-1)).toEqual(["2026-04-04", 7]);
    // 3월 29~31일은 3월, 4월 1~4일은 4월
    expect([...monthlyGains(daily)]).toEqual([["2026-03", 13], ["2026-04", 22]]);
  });

  test("전체 증가의 절반이 몰린 가장 짧은 구간을 고른다", () => {
    expect(burstOf(gains({ "2026-01": 10, "2026-02": 70, "2026-03": 20 }))).toEqual({ from: "2026-02", to: "2026-02", share: 70 });
    expect(burstOf(gains({ "2026-01": 10, "2026-02": 30, "2026-03": 40, "2026-04": 20 }))).toEqual({ from: "2026-02", to: "2026-03", share: 70 });
  });

  test("길이가 같으면 더 많이 몰린 쪽, 그것도 같으면 이른 쪽이다", () => {
    expect(burstOf(gains({ "2026-01": 20, "2026-02": 30, "2026-03": 30, "2026-04": 20 }))).toMatchObject({ from: "2026-02", to: "2026-03" });
    expect(burstOf(gains({ "2026-01": 50, "2026-02": 50 }))).toMatchObject({ from: "2026-01", to: "2026-01" });
  });

  test("별이 없던 달도 구간의 길이로 센다", () => {
    expect(burstOf(gains({ "2025-11": 45, "2026-02": 55 }))).toMatchObject({ from: "2026-02", to: "2026-02" });
    expect(burstOf(gains({ "2025-11": 30, "2026-02": 30, "2026-03": 30 }))).toMatchObject({ from: "2026-02", to: "2026-03" });
  });

  test("별이 하나도 없으면 구간을 정하지 않는다", () => {
    expect(burstOf(new Map())).toBeNull();
    expect(burstOf(gains({ "2026-01": 0 }))).toBeNull();
  });

  test("지금 속도는 가장 빨랐던 30일에 견준 비율이다", () => {
    const day = (i: number) => new Date(Date.parse("2026-01-01T00:00:00Z") + i * 86_400_000).toISOString().slice(0, 10);
    const daily: [string, number][] = Array.from({ length: 90 }, (_, i) => [day(i), i < 30 ? 100 : i < 60 ? 50 : 10]);
    expect(paceOf(daily, day(89))).toBe(10);
    // 나온 지 30일이 안 되면 견줄 앞날이 없다
    expect(paceOf(daily.slice(0, 20), day(19))).toBeNull();
  });

  test("공개한 때는 별이 처음 10개 모인 날이다", () => {
    expect(openedOn([["2025-08-01", 1], ["2026-02-24", 0], ["2026-02-25", 40]])).toBe("2026-02-25");
    expect(openedOn([["2025-08-01", 9]])).toBeNull();
  });

  test("저장소가 여럿이면 날마다 더한다", () => {
    expect(addGains([[["2026-05-01", 1], ["2026-05-02", 2]], [["2026-05-02", 3]]])).toEqual([["2026-05-01", 1], ["2026-05-02", 5]]);
  });

  test("이벤트 자료가 달마다 다르게 빠진 만큼 되돌려 견준다", () => {
    // 전체 이벤트가 10분의 1로 준 달에는 이 저장소의 이벤트도 10배로 본다
    const totals = gains({ "2026-04": 1000, "2026-05": 1000, "2026-06": 100 });
    const fixed = correctGaps(gains({ "2026-04": 20, "2026-05": 10, "2026-06": 5 }), totals);
    expect(burstOf(fixed)).toMatchObject({ from: "2026-06", to: "2026-06" });
    // 전체 건수를 모르는 달은 셀 수 없다
    expect([...correctGaps(gains({ "2026-07": 5 }), totals)]).toEqual([]);
  });

  test("두 자료가 한 달 안쪽으로 다르면 그대로, 겹치기만 하면 넓게, 안 겹치면 정하지 않는다", () => {
    const span = (from: string, to: string) => ({ from, to });
    expect(settle(span("2025-12", "2026-02"), span("2026-01", "2026-02"))).toEqual({ ...span("2025-12", "2026-02"), check: "match" });
    expect(settle(span("2026-03", "2026-06"), span("2026-01", "2026-04"))).toEqual({ ...span("2026-01", "2026-06"), check: "widened" });
    expect(settle(span("2026-02", "2026-02"), span("2026-04", "2026-04"))).toBeNull();
    expect(settle(span("2026-02", "2026-02"), null)).toBeNull();
  });
});
