import { lineup } from "@/domain/lineup";
import { packPool } from "@/domain/pool";
import { summarize } from "@/domain/stats";
import { describe, expect, it } from "vitest";
import { bracket, bracketPlacement, drawPlan, placeName, roundName, validScore } from "@/domain/tournament";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`);

describe("skor", () => {
  it("yalnızca tamamlanmış serileri kabul eder", () => {
    expect(validScore(3, 2, 1)).toBe(true);
    expect(validScore(1, 1, 0)).toBe(true);
    for (const [bo, a, b] of [[3, 1, 0], [3, 2, 2], [3, 3, 0], [1, 0, 0], [3, 2, -1], [3, 1.5, 2]] as const) expect(validScore(bo, a, b)).toBe(false);
  });
});

it("maç özeti galibiyet, KDA ve şampiyonları sayar", () => {
  const m = (championId: number, win: boolean, kills: number, deaths: number, assists: number, role = "jungle") => ({ championId, win, kills, deaths, assists, cs: 150, role, seconds: 1800 });
  expect(summarize([])).toBeNull();
  const s = summarize([m(33, true, 4, 2, 10), m(33, false, 2, 4, 4), m(1, true, 5, 0, 5, "")])!;
  expect(s).toMatchObject({ games: 3, wins: 2, losses: 1, rate: 67, kda: 5, csPerMinute: 5, roles: [{ role: "jungle", games: 2 }] });
  expect(s.champions[0]).toMatchObject({ championId: 33, games: 2, rate: 50 });
  expect(s.champions[1]!.kda).toBeNull();
});

it("havuz balonları çakışmaz, daireye sığar, alanları puanla orantılıdır", () => {
  const { bubbles } = packPool(Array.from({ length: 142 }, (_, i) => ({ id: i, points: i === 141 ? 0 : Math.round(379_360 / (i + 1)) })), 0);
  expect(bubbles).toHaveLength(141);
  for (const [i, a] of bubbles.entries()) {
    expect(Math.hypot(a.x - 50, a.y - 50) + a.r).toBeLessThanOrEqual(50.001);
    for (const b of bubbles.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r - 0.001);
  }
  expect((bubbles[0]!.r / bubbles[3]!.r) ** 2).toBeCloseTo(bubbles[0]!.points / bubbles[3]!.points, 3);
});

it("kadro önce ana role, sonra ikinci role, sonra boş yere yerleşir", () => {
  const p = (id: string, primary: string, secondary = "fill") => ({ id, primary, secondary });
  const ids = (list: ReturnType<typeof p>[]) => Object.fromEntries(Object.entries(lineup(list)).map(([k, v]) => [k, v?.id ?? null]));
  expect(ids([])).toEqual({ top: null, jungle: null, mid: null, adc: null, support: null });
  expect(ids([p("a", "mid", "top"), p("b", "mid", "top"), p("c", "top"), p("d", "fill")])).toEqual({ top: "c", jungle: "b", mid: "a", adc: "d", support: null });
  // Takımda seçilen roller yalnızca kadro tamken geçerli.
  const fixed = ["support", "adc", "mid", "jungle", "top"].map((role, i) => ({ ...p(`p${i}`, "mid"), fixed: role }));
  expect(ids(fixed)).toEqual({ top: "p4", jungle: "p3", mid: "p2", adc: "p1", support: "p0" });
  expect(ids(fixed.slice(0, 4)).mid).toBe("p0");
  expect(Object.values(ids(Array.from({ length: 7 }, (_, i) => p(`p${i}`, "adc"))))).not.toContain(null);
});

describe("eleme ağacı", () => {
  it("6 takımda ilk iki seri başı bay geçer", () => {
    const slots = bracket(ids(6));
    expect(slots).toHaveLength(7);
    expect(slots.filter((s) => s.bye).map((s) => s.home ?? s.away).sort()).toEqual(["t1", "t2"]);
    const semis = slots.filter((s) => s.round === 2).flatMap((s) => [s.home, s.away]).filter(Boolean);
    expect(semis.sort()).toEqual(["t1", "t2"]);
  });
  it.each(Array.from({ length: 29 }, (_, i) => i + 4))("%i takımın hepsi tam bir kez yer alır", (n) => {
    const first = bracket(ids(n)).filter((s) => s.round === 1).flatMap((s) => [s.home, s.away]).filter(Boolean);
    expect(first.sort()).toEqual(ids(n).sort());
  });
  it("kura özeti takım sayısına uyar", () => {
    expect([4, 5, 6, 8, 9, 16, 17].map(drawPlan)).toEqual([
      { start: "Yarı final", byes: 0 }, { start: "Çeyrek final", byes: 3 }, { start: "Çeyrek final", byes: 2 }, { start: "Çeyrek final", byes: 0 },
      { start: "Son 16", byes: 7 }, { start: "Son 16", byes: 0 }, { start: "Son 32", byes: 15 }]);
  });
  it("dereceler ve tur adları", () => {
    expect([bracketPlacement(3, 3), bracketPlacement(3, 2), bracketPlacement(3, 1)]).toEqual([2, 3, 5]);
    expect([1, 2, 3, 5, 9].map(placeName)).toEqual(["Şampiyon", "Finalist", "Yarı finalist", "Çeyrek finalist", "Son 16"]);
    expect([1, 2, 3].map((r) => roundName(3, r))).toEqual(["Çeyrek final", "Yarı final", "Final"]);
  });
});
