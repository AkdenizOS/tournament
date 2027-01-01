/** Turnuva kuralları: fikstür, puan tablosu, eleme ağacı. Veritabanı bilmez. */

/** Riot kuralı: bir turnuvada en az 20 katılımcı olmalı. */
export const MIN_PLAYERS = 20;
export const TEAM_SIZE = 5;
export const MAX_ROSTER = 7;
export const MIN_TEAMS = MIN_PLAYERS / TEAM_SIZE;
export const PLAYOFF_TEAMS = 4;

export const PLACEMENT_POINTS = [
  { upTo: 1, points: 100, label: "Şampiyon" },
  { upTo: 2, points: 70, label: "Finalist" },
  { upTo: 4, points: 45, label: "İlk 4" },
  { upTo: 8, points: 25, label: "İlk 8" },
  { upTo: Infinity, points: 10, label: "Katılım" },
] as const;
export const placementPoints = (place: number) => PLACEMENT_POINTS.find((p) => place <= p.upTo)!.points;

export type Pairing = { round: number; position: number; home: string; away: string };

/** Çember yöntemi: herkes herkesle bir kez, turda en fazla bir maç. */
export function roundRobin(ids: string[]): Pairing[] {
  const ring: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const out: Pairing[] = [];
  for (let round = 1; round < ring.length; round++) {
    let position = 0;
    for (let i = 0; i < ring.length / 2; i++) {
      const a = ring[i], b = ring[ring.length - 1 - i];
      if (!a || !b) continue;
      const flip = i === 0 && round % 2 === 0;
      out.push({ round, position: position++, home: flip ? b : a, away: flip ? a : b });
    }
    ring.splice(1, 0, ring.pop()!);
  }
  return out;
}

export function validScore(bestOf: number, a: number, b: number) {
  const need = Math.ceil(bestOf / 2);
  return Number.isInteger(a) && Number.isInteger(b) && Math.min(a, b) >= 0 && Math.max(a, b) === need && Math.min(a, b) < need;
}

/** Net galibiyet 3-0. Seri son oyuna kaldıysa 2-1. */
export function seriesPoints(bestOf: number, own: number, other: number) {
  const decider = bestOf > 1 && Math.abs(own - other) === 1;
  return own > other ? (decider ? 2 : 3) : decider ? 1 : 0;
}

export type Result = { home: string; away: string; homeScore: number; awayScore: number; bestOf: number };
export type Row = { id: string; played: number; won: number; lost: number; gamesWon: number; gamesLost: number; points: number };

function tally(ids: string[], results: Result[]) {
  const rows = new Map<string, Row>(ids.map((id) => [id, { id, played: 0, won: 0, lost: 0, gamesWon: 0, gamesLost: 0, points: 0 }]));
  for (const r of results) {
    for (const [id, own, other] of [[r.home, r.homeScore, r.awayScore], [r.away, r.awayScore, r.homeScore]] as const) {
      const row = rows.get(id);
      if (!row) continue;
      row.played++;
      if (own > other) row.won++; else row.lost++;
      row.gamesWon += own;
      row.gamesLost += other;
      row.points += seriesPoints(r.bestOf, own, other);
    }
  }
  return rows;
}

/** Sıra: puan, eşitlerin kendi aralarındaki puan, oyun averajı, galibiyet, kura (ids sırası). */
export function standings(ids: string[], results: Result[]): Row[] {
  const rows = tally(ids, results);
  const byPoints = new Map<number, string[]>();
  for (const id of ids) {
    const p = rows.get(id)!.points;
    byPoints.set(p, [...(byPoints.get(p) ?? []), id]);
  }
  return [...byPoints.entries()].sort(([a], [b]) => b - a).flatMap(([, tied]) => {
    const mini = tally(tied, results.filter((r) => tied.includes(r.home) && tied.includes(r.away)));
    return tied.map((id) => rows.get(id)!).sort((a, b) =>
      mini.get(b.id)!.points - mini.get(a.id)!.points ||
      (b.gamesWon - b.gamesLost) - (a.gamesWon - a.gamesLost) ||
      b.won - a.won || ids.indexOf(a.id) - ids.indexOf(b.id));
  });
}

export type Slot = { round: number; position: number; home: string | null; away: string | null; bye: boolean };

/** 1. seri başı ile 2. seri başı ancak finalde karşılaşır. */
function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) order = order.flatMap((s) => [s, order.length * 2 + 1 - s]);
  return order;
}

export const nextSlot = (round: number, position: number) =>
  ({ round: round + 1, position: Math.floor(position / 2), side: position % 2 === 0 ? "home" as const : "away" as const });

/** Tek maçlı eleme. Takım sayısı 2'nin kuvveti değilse üst sıralar ilk turu bay geçer. */
export function bracket(seeded: string[]): Slot[] {
  const size = 2 ** Math.ceil(Math.log2(seeded.length));
  const rounds = Math.log2(size);
  const slots: Slot[] = [];
  for (let round = 1; round <= rounds; round++) {
    for (let position = 0; position < size / 2 ** round; position++) slots.push({ round, position, home: null, away: null, bye: false });
  }
  const order = seedOrder(size);
  for (const slot of slots.filter((s) => s.round === 1)) {
    slot.home = seeded[order[slot.position * 2]! - 1] ?? null;
    slot.away = seeded[order[slot.position * 2 + 1]! - 1] ?? null;
    if (slot.home && slot.away) continue;
    slot.bye = true;
    const next = nextSlot(1, slot.position);
    const target = slots.find((s) => s.round === next.round && s.position === next.position);
    if (target) target[next.side] = slot.home ?? slot.away;
  }
  return slots;
}

/** Aynı turda elenenler aynı dereceyi paylaşır: yarı finalde elenen iki takım da 3. */
export const bracketPlacement = (totalRounds: number, lostInRound: number) => 2 ** (totalRounds - lostInRound) + 1;

export function roundName(totalRounds: number, round: number) {
  return ["Final", "Yarı final", "Çeyrek final", "Son 16"][totalRounds - round] ?? `${round}. tur`;
}
