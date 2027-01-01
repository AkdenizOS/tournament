/** Turnuva kuralları: eleme ağacı, turlar, dereceler. Veritabanı bilmez. */

/** Riot kuralı: bir turnuvada en az 20 katılımcı olmalı. */
export const MIN_PLAYERS = 20;
export const TEAM_SIZE = 5;
export const MAX_ROSTER = 7;
export const MIN_TEAMS = MIN_PLAYERS / TEAM_SIZE;
/** Takım sınırının tavanı. Sınırın dolması gerekmez; ağaç kayıtlı takım sayısına göre kurulur. */
export const MAX_TEAMS = 32;

export function validScore(bestOf: number, a: number, b: number) {
  const need = Math.ceil(bestOf / 2);
  return Number.isInteger(a) && Number.isInteger(b) && Math.min(a, b) >= 0 && Math.max(a, b) === need && Math.min(a, b) < need;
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

/** Bu kadar takımla kura çekilirse ne olur: ilk turun adı ve ilk turu bay geçecek takım sayısı. */
export function drawPlan(teams: number) {
  const rounds = Math.ceil(Math.log2(teams));
  return { start: roundName(rounds, 1), byes: 2 ** rounds - teams };
}

/** Aynı turda elenenler aynı dereceyi paylaşır: yarı finalde elenen iki takım da 3. */
export const bracketPlacement = (totalRounds: number, lostInRound: number) => 2 ** (totalRounds - lostInRound) + 1;

export function roundName(totalRounds: number, round: number) {
  return ["Final", "Yarı final", "Çeyrek final", "Son 16", "Son 32"][totalRounds - round] ?? `${round}. tur`;
}
/** Turnuva sonundaki derecenin adı. */
export const placeName = (place: number) => place === 1 ? "Şampiyon" : place === 2 ? "Finalist" : place <= 4 ? "Yarı finalist" : place <= 8 ? "Çeyrek finalist" : place <= 16 ? "Son 16" : "Son 32";
